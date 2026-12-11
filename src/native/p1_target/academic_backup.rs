//! EV-0137: bounded native academic DB+blob backup and sealed restore.
//! Trusted synthetic caller only; no writable activation or epoch selection.
use super::*;
use std::collections::BTreeSet;
#[path = "academic_activation.rs"]
pub(in super::super) mod academic_activation;
const DB_MAX:usize=32*1024*1024;
const SNAP:&str="snapshot.sqlite";
const META:&str="manifest.json";
const COMPLETE:&str="complete.json";
const READY:&str="ready.json";
const META_MAX:usize=8192;
#[derive(Debug,Clone,PartialEq,Eq)]
pub struct AcademicBackupReceipt {pub manifest_sha256:String,pub payload_files:usize}
// Windows root identity, overlap and inventory helpers from P0 blob 92eddbb.
fn identity(f:&File)->StoreResult<(u32,u32,u32)> {
    let mut info:FileInfo=unsafe {zeroed()};
    if unsafe {GetFileInformationByHandle(f.as_raw_handle(),&mut info)}==0 {return guard("BACKUP_ROOT_IDENTITY");}
    Ok((info.volume,info.index_high,info.index_low))
}
fn disjoint(a:&PrivateRoot,b:&PrivateRoot)->StoreResult<()> {
    let ai=identity(a._ancestors.last().ok_or(StoreError::Guard("BACKUP_ROOT_IDENTITY"))?)?;
    let bi=identity(b._ancestors.last().ok_or(StoreError::Guard("BACKUP_ROOT_IDENTITY"))?)?;
    for f in &a._ancestors {if identity(f)?==bi {return guard("BACKUP_SCOPE");}}
    for f in &b._ancestors {if identity(f)?==ai {return guard("BACKUP_SCOPE");}}
    Ok(())
}
fn names(root:&PrivateRoot)->StoreResult<BTreeSet<String>> {
    dir_check(root)?;
    let mut out=BTreeSet::new();
    for (i,e) in io(fs::read_dir(&root.path))?.enumerate() {
        if i>=3004 {return guard("BACKUP_LIMIT");}
        out.insert(io(e)?.file_name().into_string().map_err(|_|StoreError::Guard("BACKUP_FILENAME"))?);
    }
    Ok(out)
}
fn exact(root:&PrivateRoot,expected:&BTreeSet<String>)->StoreResult<()> {
    if names(root)?!=*expected {return guard("BACKUP_INVENTORY");} Ok(())
}

fn id_ok(s:&str)->bool {
    !s.is_empty()&&s.len()<=64&&(s.as_bytes()[0].is_ascii_lowercase()||s.as_bytes()[0].is_ascii_digit())
        &&s.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'-'||b==b'_')
}
fn bound(db:&Connection)->StoreResult<()> {
    let pages:i64=db.query_row("PRAGMA page_count",[],|r|r.get(0))?;
    let size:i64=db.query_row("PRAGMA page_size",[],|r|r.get(0))?;
    if pages<=0||size<=0||(pages as u64).saturating_mul(size as u64)>DB_MAX as u64{return guard("BACKUP_DB_LIMIT");}
    academic_schema::verify_academic(db)?;
    academic_lifecycle::view(db)?;
    Ok(())
}
const TABLES:[&str;21]=["academic_period","academic_source","custody_operation","document_blob","domain_event","evidence_link","extraction_job","fact_candidate","module_instance","module_period","operation_receipt","programme","reminder_intent","reminder_rule","schema_migration","source_anchor","source_association","source_revision","task","task_event","workspace"];
// All tables and columns, ordered and compared as SQLite typed values.
// Only fixed verified schema table names; no caller supplied SQL.
fn same_data(a:&Connection,b:&Connection)->StoreResult<()> {
    bound(a)?;bound(b)?;
    let expected:BTreeSet<String>=TABLES.iter().map(|s|s.to_string()).collect();
    let actual:BTreeSet<String>=crate::schema(a)?.into_iter().filter(|r|r.0=="table").map(|r|r.1).collect();
    if expected!=actual{return guard("BACKUP_TABLE_SCOPE");}
    for table in TABLES{
        let n=a.prepare(&format!("SELECT * FROM {table} LIMIT 0"))?.column_count();
        if n==0||n>64{return guard("BACKUP_TABLE_SCOPE");}
        let order=(1..=n).map(|i|i.to_string()).collect::<Vec<_>>().join(",");
        let sql=format!("SELECT * FROM {table} ORDER BY {order}");
        let(mut sa,mut sb)=(a.prepare(&sql)?,b.prepare(&sql)?);
        let(mut ra,mut rb)=(sa.query([])?,sb.query([])?);
        loop{match(ra.next()?,rb.next()?){
            (None,None)=>break,
            (Some(x),Some(y))=>{for i in 0..n{
                if x.get::<_,rusqlite::types::Value>(i)?!=y.get::<_,rusqlite::types::Value>(i)?{return guard("BACKUP_DATA_MISMATCH");}
            }},
            _=>return guard("BACKUP_DATA_MISMATCH"),
        }}
    }
    Ok(())
}
fn snapshot(root:&PrivateRoot)->StoreResult<Connection>{
    for name in ["snapshot.sqlite-wal","snapshot.sqlite-shm","snapshot.sqlite-journal"]{
        if read_optional(root,name,DB_MAX)?.is_some(){return guard("BACKUP_SIDECAR");}
    }
    let b=required(root,SNAP,DB_MAX)?;
    if b.len()<100||&b[..16]!=b"SQLite format 3\0"||b[18]!=1||b[19]!=1{return guard("BACKUP_DB_HEADER");}
    let db=Connection::open_with_flags(root.path.join(SNAP),OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    db.busy_timeout(std::time::Duration::from_millis(1000))?;
    db.pragma_update(None,"foreign_keys",true)?;
    bound(&db)?;Ok(db)
}
struct Payload{stages:PrivateRoot,manifests:PrivateRoot,blobs:PrivateRoot}
impl Payload{
    fn open(root:&PrivateRoot,fresh:bool)->StoreResult<Self>{
        let open=|name:&str|if fresh{PrivateRoot::create_new(&root.path.join(name))}else{PrivateRoot::open(&root.path.join(name))};
        Ok(Self{stages:open("stages")?,manifests:open("manifests")?,blobs:open("blobs")?})
    }
    fn entries(&self)->[(&PrivateRoot,&'static str,String,usize);4]{
        [(&self.stages,"stages",stage(PEND),MAX),
         (&self.manifests,"manifests",manifest_name(REG),1024),
         (&self.manifests,"manifests",manifest_name(PEND),1024),
         (&self.blobs,"blobs",blob(REGISTERED),MAX)]
    }
    fn verify(&self,db:&Connection)->StoreResult<()>{verify_inner(db,&self.stages,&self.manifests,&self.blobs)}
    fn copy_into(&self,dest:&Self)->StoreResult<()>{
        for((src,folder,name,max),(dst,other,target,limit))in self.entries().into_iter().zip(dest.entries()){
            if folder!=other||name!=target||max!=limit{return guard("BACKUP_FILE_SCOPE");}
            let b=required(src,&name,max)?;write_new(dst,&target,&b)?;
            if required(dst,&target,limit)?!=b{return guard("BACKUP_COPY");}
        }Ok(())
    }
}
fn expected(seal:Option<&str>)->BTreeSet<String>{
    let mut n:BTreeSet<String>=[SNAP,META,"stages","manifests","blobs"].into_iter().map(str::to_owned).collect();
    if let Some(m)=seal{n.insert(m.to_owned());}n
}
fn inventory(root:&PrivateRoot,p:&Payload)->StoreResult<String>{
    let before=required(root,SNAP,DB_MAX)?;
    let db=snapshot(root)?;p.verify(&db)?;
    let mut entries=Vec::new();
    for(dir,folder,name,max)in p.entries(){
        let b=required(dir,&name,max)?;
        entries.push(format!(r#"{{"name":"{folder}/{name}","sha256":"{}","byteLength":{}}}"#,hash(&b),b.len()));
    }
    db.close().map_err(|(_,e)|StoreError::Sql(e))?;
    if required(root,SNAP,DB_MAX)?!=before{return guard("BACKUP_DB_CHANGED");}
    let meta=format!(r#"{{"version":1,"workspaceId":"p1-fixture","schemaVersion":7,"database":{{"name":"snapshot.sqlite","sha256":"{}","byteLength":{}}},"files":[{}]}}"#,hash(&before),before.len(),entries.join(","));
    if meta.len()>META_MAX{return guard("BACKUP_LIMIT");}Ok(meta)
}
fn marker(d:&str)->String{format!(r#"{{"version":1,"manifestSha256":"{d}"}}"#)}
fn validate_inner(dir:&PrivateRoot,seal:&str)->StoreResult<AcademicBackupReceipt>{
    exact(dir,&expected(Some(seal)))?;
    let meta=required(dir,META,META_MAX)?;let d=hash(&meta);
    if required(dir,seal,1024)?!=marker(&d).as_bytes(){return guard("BACKUP_MARKER");}
    let p=Payload::open(dir,false)?;
    if inventory(dir,&p)?.as_bytes()!=meta{return guard("BACKUP_MANIFEST");}
    exact(dir,&expected(Some(seal)))?;
    Ok(AcademicBackupReceipt{manifest_sha256:d,payload_files:4})
}
fn seal(dir:&PrivateRoot,p:&Payload,meta:&str,name:&str,interrupt:bool)->StoreResult<AcademicBackupReceipt>{
    write_new(dir,META,meta.as_bytes())?;
    if inventory(dir,p)?!=meta{return guard("BACKUP_MANIFEST");}
    exact(dir,&expected(None))?;
    #[cfg(test)]
    if interrupt{std::process::exit(77);}
    #[cfg(not(test))]
    let _=interrupt;
    write_new(dir,name,marker(&hash(meta.as_bytes())).as_bytes())?;
    validate_inner(dir,name)
}
pub(in super::super) fn validate_backup(path:&Path)->StoreResult<AcademicBackupReceipt>{
    let _scope=OwnerScope::enter()?;validate_inner(&PrivateRoot::open(path)?,COMPLETE)
}
pub(in super::super) fn validate_generation(path:&Path)->StoreResult<AcademicBackupReceipt>{
    let _scope=OwnerScope::enter()?;validate_inner(&PrivateRoot::open(path)?,READY)
}
pub(in super::super) fn create_backup(store:&mut AcademicStore,root:&Path,k:&str)->StoreResult<AcademicBackupReceipt>{
    create_inner(store,root,k,false)
}
fn create_inner(store:&mut AcademicStore,root:&Path,k:&str,interrupt:bool)->StoreResult<AcademicBackupReceipt>{
    if store.blocked{return guard("CUSTODY_RECONCILE_REQUIRED");}
    if !id_ok(k){return guard("BACKUP_ID");}
    let _scope=OwnerScope::enter()?;
    let result=(||->StoreResult<AcademicBackupReceipt>{
        store.root.verify_database_family()?;
        let dest=PrivateRoot::open(root)?;disjoint(&store.root,&dest)?;
        let live=store.root.path.join(DB);let payload=Payload::open(&store.root,false)?;
        let tx=store.db.transaction_with_behavior(crate::TransactionBehavior::Immediate)?;
        bound(&tx)?;payload.verify(&tx)?;
        let dir=PrivateRoot::create_new(&dest.path.join(format!("backup-{k}")))?;
        write_new(&dir,SNAP,b"")?;
        {
            let reader=Connection::open_with_flags(&live,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
            reader.busy_timeout(std::time::Duration::from_millis(1000))?;
            reader.execute("VACUUM INTO ?",[dir.path.join(SNAP).to_str().ok_or(StoreError::Guard("BACKUP_PATH"))?])?;
        }
        {
            let f=io(OpenOptions::new().read(true).write(true)
                .access_mode(0x80000000|0x40000000|READ_CONTROL|READ_ATTRIBUTES)
                .share_mode(0).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS).open(dir.path.join(SNAP)))?;
            check_info(&f,false)?;check_acl(&f,&dir.user,false)?;io(f.sync_all())?;
        }
        {let saved=snapshot(&dir)?;same_data(&tx,&saved)?;}
        let copied=Payload::open(&dir,true)?;payload.copy_into(&copied)?;payload.verify(&tx)?;
        let meta=inventory(&dir,&copied)?;let proof=seal(&dir,&copied,&meta,COMPLETE,interrupt)?;
        tx.commit()?;Ok(proof)
    })();
    if store.root.verify_database_family().and_then(|_|verify_if_present(&store.root,&store.db)).is_err(){
        store.blocked=true;return guard("CUSTODY_RECONCILE_REQUIRED");
    }
    result
}
pub(in super::super) fn stage_restore(bundle:&Path,root:&Path,k:&str)->StoreResult<AcademicBackupReceipt>{
    if !id_ok(k){return guard("RESTORE_ID");}
    let _scope=OwnerScope::enter()?;
    let src=PrivateRoot::open(bundle)?;let dest=PrivateRoot::open(root)?;disjoint(&src,&dest)?;
    let proof=validate_inner(&src,COMPLETE)?;let meta=required(&src,META,META_MAX)?;
    let dir=PrivateRoot::create_new(&dest.path.join(format!("generation-{k}")))?;
    write_new(&dir,SNAP,&required(&src,SNAP,DB_MAX)?)?;
    let sp=Payload::open(&src,false)?;let dp=Payload::open(&dir,true)?;sp.copy_into(&dp)?;
    let rebuilt=inventory(&dir,&dp)?;
    if rebuilt.as_bytes()!=meta||hash(&meta)!=proof.manifest_sha256||validate_inner(&src,COMPLETE)?!=proof{return guard("RESTORE_SOURCE_CHANGED");}
    let result=seal(&dir,&dp,&rebuilt,READY,false)?;
    if result!=proof{return guard("RESTORE_MANIFEST");}Ok(result)
}
#[cfg(test)]
mod tests{
    use super::*;
    use std::{process::{Command,Stdio},time::{Instant,Duration}};
    fn path(k:&str)->PathBuf{PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(k)}
    fn setup(k:&str)->(AcademicStore,PathBuf,PathBuf){
        let mut s=AcademicStore::create_new(&path(&format!("p1-backup-live-{k}")),1).unwrap();
        s.seed_synthetic_custody(2).unwrap();
        let v=s.view().unwrap();s.execute("archive",Action::Archive,&v.review_digest,true,3).unwrap();
        let b=path(&format!("p1-backups-{k}"));let r=path(&format!("p1-restores-{k}"));
        PrivateRoot::create_new(&b).unwrap();PrivateRoot::create_new(&r).unwrap();(s,b,r)
    }
    fn saved(k:&str)->(AcademicStore,PathBuf,PathBuf,AcademicBackupReceipt){
        let(mut s,b,r)=setup(k);let p=create_backup(&mut s,&b,"one").unwrap();(s,b.join("backup-one"),r,p)
    }
    #[test] fn exact_snapshot_and_sealed_generation_survive_live_change(){
        let(mut s,b,r,p)=saved("exact");assert_eq!(p.payload_files,4);assert_eq!(validate_backup(&b).unwrap(),p);
        assert_eq!(stage_restore(&b,&r,"one").unwrap(),p);let g=r.join("generation-one");
        let archived=s.view().unwrap();s.execute("restore",Action::Restore,&archived.review_digest,true,4).unwrap();
        {let _scope=OwnerScope::enter().unwrap();let root=PrivateRoot::open(&g).unwrap();let snap=snapshot(&root).unwrap();
        assert_eq!(academic_lifecycle::view(&snap).unwrap(),archived);assert!(same_data(&s.db,&snap).is_err());}
        assert_eq!(validate_generation(&g).unwrap(),p);assert_eq!(validate_backup(&b).unwrap(),p);s.close().unwrap();
    }
    #[test] fn missing_registered_payload_rejected(){
        let(s,b,r,_)=saved("missing");fs::remove_file(b.join("blobs").join(blob(REGISTERED))).unwrap();
        assert!(validate_backup(&b).is_err());assert!(stage_restore(&b,&r,"one").is_err());assert!(!r.join("generation-one").exists());s.close().unwrap();
    }
    #[test] fn corrupted_pending_payload_rejected(){
        let(s,b,r,_)=saved("corrupt");fs::write(b.join("stages").join(stage(PEND)),b"bad synthetic data").unwrap();
        assert!(validate_backup(&b).is_err());assert!(stage_restore(&b,&r,"one").is_err());assert!(!r.join("generation-one").exists());s.close().unwrap();
    }
    #[test] fn missing_or_changed_seal_rejected(){
        let(s,b,r,_)=saved("seal");fs::write(b.join(COMPLETE),b"{}").unwrap();assert!(validate_backup(&b).is_err());
        fs::remove_file(b.join(COMPLETE)).unwrap();assert!(stage_restore(&b,&r,"one").is_err());assert!(!r.join("generation-one").exists());s.close().unwrap();
    }
    #[test] fn rejects_overlap_invalid_ids_and_existing_destination(){
        let(mut s,b,r)=setup("overlap");let nested=s.root.path.join("nested");PrivateRoot::create_new(&nested).unwrap();
        assert!(matches!(create_backup(&mut s,&nested,"one"),Err(StoreError::Guard("BACKUP_SCOPE"))));
        for k in ["../bad","UPPER","a:stream",""]{assert!(create_backup(&mut s,&b,k).is_err());}
        let p=create_backup(&mut s,&b,"one").unwrap();let bundle=b.join("backup-one");
        assert!(create_backup(&mut s,&b,"one").is_err());assert_eq!(validate_backup(&bundle).unwrap(),p);
        assert!(stage_restore(&bundle,&bundle,"one").is_err());stage_restore(&bundle,&r,"one").unwrap();
        assert!(stage_restore(&bundle,&r,"one").is_err());assert_eq!(validate_generation(&r.join("generation-one")).unwrap(),p);s.close().unwrap();
    }
    #[test] fn unseeded_fixture_refused(){
        let mut s=AcademicStore::create_new(&path("p1-backup-unseeded"),1).unwrap();let b=path("p1-backup-unseeded-dest");PrivateRoot::create_new(&b).unwrap();
        assert!(create_backup(&mut s,&b,"one").is_err());assert!(!b.join("backup-one").exists());s.close().unwrap();
    }
    #[test] fn extra_generation_payload_refused(){
        let(s,b,r,p)=saved("extra");stage_restore(&b,&r,"one").unwrap();let g=r.join("generation-one");
        {let _scope=OwnerScope::enter().unwrap();let root=PrivateRoot::open(&g.join("blobs")).unwrap();write_new(&root,"extra",b"synthetic orphan").unwrap();}
        assert!(validate_generation(&g).is_err());assert_eq!(validate_backup(&b).unwrap(),p);s.close().unwrap();
    }
    #[test] fn abrupt_before_completion_preserves_live(){
        if std::env::var_os("ACADEMIQ_P1_BACKUP_CHILD").is_some(){
            let mut s=AcademicStore::open_existing(&path("p1-backup-live-abrupt")).unwrap();
            create_inner(&mut s,&path("p1-backups-abrupt"),"one",true).unwrap();panic!("interrupt not reached");
        }
        let(s,b,_r)=setup("abrupt");s.close().unwrap();
        let log=fs::OpenOptions::new().write(true).create_new(true).open(path("p1-backup-child.log")).unwrap();let err=log.try_clone().unwrap();
        let name=format!("{}::abrupt_before_completion_preserves_live",module_path!().split_once("::").unwrap().1);
        let mut child=Command::new(std::env::current_exe().unwrap()).args(["--exact",name.as_str(),"--nocapture"])
            .env("ACADEMIQ_P1_BACKUP_CHILD","1").stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop{match child.try_wait(){
            Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();panic!("academic backup child deadline");}
        }};
        assert_eq!(status.code(),Some(77));let incomplete=b.join("backup-one");
        assert!(incomplete.join(META).is_file());assert!(!incomplete.join(COMPLETE).exists());assert!(validate_backup(&incomplete).is_err());
        let mut s=AcademicStore::open_existing(&path("p1-backup-live-abrupt")).unwrap();assert!(s.view().unwrap().archived);
        let p=create_backup(&mut s,&b,"two").unwrap();assert_eq!(validate_backup(&b.join("backup-two")).unwrap(),p);
        assert!(!incomplete.join(COMPLETE).exists());s.close().unwrap();
    }
}
