//! Bounded synthetic Windows backup bundles. No live restore or retention.
//! Trusted serialized caller; no adversarial concurrent file access.
use super::*;
use std::collections::{BTreeMap,BTreeSet};
const DB_MAX:usize=32*1024*1024;
const TOTAL:usize=64*1024*1024;
const MANIFEST_MAX:usize=512*1024;
const SNAP:&str="snapshot.sqlite";
const META:&str="manifest.json";
const DONE:&str="complete.json";

#[derive(Debug,Clone,PartialEq,Eq)]
pub struct BackupReceipt {pub manifest_sha256:String,pub files:usize}
type Entries=BTreeMap<String,(String,usize)>;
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
fn bound_db(db:&Connection)->StoreResult<()> {
    let pages:i64=db.query_row("PRAGMA page_count",[],|r|r.get(0))?;
    let size:i64=db.query_row("PRAGMA page_size",[],|r|r.get(0))?;
    if pages<=0||size<=0||(pages as u64).saturating_mul(size as u64)>DB_MAX as u64 {return guard("BACKUP_DB_LIMIT");}
    verify_fixture(db)
}
fn same_data(a:&Connection,b:&Connection)->StoreResult<()> {
    for sql in [
        "SELECT json_array(version,checksum,applied_at_ms) FROM schema_migration ORDER BY version",
        "SELECT json_array(id,name,zone,version) FROM workspace ORDER BY id",
        "SELECT json_array(workspace_id,command_id,operation,request_digest,result_json,committed_at_ms) FROM operation_receipt ORDER BY workspace_id,command_id",
        "SELECT json_array(workspace_id,seq,command_id,event_kind,entity_id,version,recorded_at_ms,payload_json) FROM domain_event ORDER BY workspace_id,seq",
        "SELECT json_array(id,workspace_id,kind,state,private_manifest_key,manifest_digest,attempt) FROM custody_operation ORDER BY id",
    ] {
        let (mut sa,mut sb)=(a.prepare(sql)?,b.prepare(sql)?);
        let (mut ra,mut rb)=(sa.query([])?,sb.query([])?);
        loop {match (ra.next()?,rb.next()?) {
            (None,None)=>break,
            (Some(x),Some(y)) if x.get::<_,String>(0)?==y.get::<_,String>(0)?=>(),
            _=>return guard("BACKUP_DATA_MISMATCH"),
        }}
    }
    Ok(())
}
fn snapshot(root:&PrivateRoot)->StoreResult<Connection> {
    // No SQLite sidecars may accompany a sealed standalone snapshot.
    for n in ["snapshot.sqlite-wal","snapshot.sqlite-shm","snapshot.sqlite-journal"] {
        if read_optional(root,n,DB_MAX)?.is_some() {return guard("BACKUP_SIDECAR");}
    }
    let b=required(root,SNAP,DB_MAX)?;
    if b.len()<100||&b[..16]!=b"SQLite format 3\0"||b[18]!=1||b[19]!=1 {return guard("BACKUP_DB_HEADER");}
    let db=Connection::open_with_flags(root.path.join(SNAP),OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    db.busy_timeout(Duration::from_millis(1000))?;
    bound_db(&db)?;
    Ok(db)
}
struct Source<'a>{stages:&'a PrivateRoot,manifests:&'a PrivateRoot,blobs:&'a PrivateRoot}
fn add(entries:&mut Entries,total:&mut usize,dir:&PrivateRoot,name:&str,bytes:&[u8],copy:bool)->StoreResult<()> {
    let value=(hash(bytes),bytes.len());
    if let Some(prior)=entries.get(name) {
        if prior!=&value {return guard("BACKUP_FILE_INTEGRITY");}
        return Ok(());
    }
    *total=total.checked_add(bytes.len()).ok_or(StoreError::Guard("BACKUP_LIMIT"))?;
    if *total>TOTAL {return guard("BACKUP_LIMIT");}
    if copy {write_new(dir,name,bytes)?;}
    entries.insert(name.to_owned(),value); Ok(())
}
fn inventory(dir:&PrivateRoot,source:Option<&Source<'_>>)->StoreResult<(String,Entries)> {
    inventory_mode(dir,source,source.is_some())
}
fn inventory_mode(dir:&PrivateRoot,source:Option<&Source<'_>>,copy:bool)->StoreResult<(String,Entries)> {
    let before=required(dir,SNAP,DB_MAX)?;
    let db=snapshot(dir)?;
    let mut entries=Entries::new();let mut total=before.len();
    let (mut stages,mut manifests,mut blobs)=(BTreeSet::new(),BTreeSet::new(),BTreeSet::new());
    let mut stmt=db.prepare("SELECT id,workspace_id,kind,state,private_manifest_key,manifest_digest,attempt FROM custody_operation ORDER BY id LIMIT 1001")?;
    let mut rows=stmt.query([])?;let mut count=0;
    while let Some(r)=rows.next()? {
        count+=1;if count>LIMIT {return guard("BACKUP_LIMIT");}
        let (k,w,kind,state,key,digest,attempt):(String,String,String,String,String,String,i64)=(r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?,r.get(5)?,r.get(6)?);
        if !id_ok(&k)||w!=WORKSPACE||kind!=KIND||key!=k||!digest_ok(&digest) {return guard("BACKUP_CUSTODY");}
        if !matches!((state.as_str(),attempt),("PREPARED",0)|("RECONCILED",1)) {return guard("UNRESOLVED_CUSTODY");}
        let original=FileCustody::manifest_name(&k);let name=format!("m-{k}.json");
        let b=if let Some(s)=source {required(s.manifests,&original,1024)?}else{required(dir,&name,1024)?};
        if hash(&b)!=digest {return guard("BACKUP_MANIFEST_HASH");}
        let m=Manifest::parse(&k,&b)?;
        manifests.insert(original);add(&mut entries,&mut total,dir,&name,&b,copy)?;
        let (original,name,folder)=if state=="PREPARED" {
            let o=FileCustody::stage(&k);stages.insert(o.clone());(o,format!("s-{k}.stage"),source.map(|s|s.stages))
        }else{
            let o=FileCustody::blob(&m);blobs.insert(o.clone());(o,format!("b-{}.blob",m.sha),source.map(|s|s.blobs))
        };
        let bytes=if let Some(folder)=folder {required(folder,&original,MAX)?}else{required(dir,&name,MAX)?};
        m.verify(&bytes)?;add(&mut entries,&mut total,dir,&name,&bytes,copy)?;
    }
    drop(rows);drop(stmt);db.close().map_err(|(_,e)|StoreError::Sql(e))?;
    if let Some(s)=source {exact(s.stages,&stages)?;exact(s.manifests,&manifests)?;exact(s.blobs,&blobs)?;}
    if required(dir,SNAP,DB_MAX)?!=before {return guard("BACKUP_DB_CHANGED");}
    let list=entries.iter().map(|(n,(h,l))|format!(r#"{{"name":"{n}","sha256":"{h}","byteLength":{l}}}"#)).collect::<Vec<_>>().join(",");
    let manifest=format!(r#"{{"version":1,"workspaceId":"p0-fixture","schemaVersion":2,"database":{{"name":"snapshot.sqlite","sha256":"{}","byteLength":{}}},"files":[{}]}}"#,hash(&before),before.len(),list);
    if manifest.len()>MANIFEST_MAX {return guard("BACKUP_LIMIT");}
    Ok((manifest,entries))
}
fn expected(entries:&Entries,complete:bool)->BTreeSet<String> {
    let mut result:BTreeSet<String>=entries.keys().cloned().collect();
    result.insert(SNAP.to_owned());result.insert(META.to_owned());
    if complete {result.insert(DONE.to_owned());}result
}
fn marker(digest:&str)->String {format!(r#"{{"version":1,"manifestSha256":"{digest}"}}"#)}
fn validate_inner(dir:&PrivateRoot)->StoreResult<BackupReceipt> {
    let meta=required(dir,META,MANIFEST_MAX)?;
    let digest=hash(&meta);
    if required(dir,DONE,1024)?!=marker(&digest).as_bytes() {return guard("BACKUP_MARKER");}
    let (actual,entries)=inventory(dir,None)?;
    if actual.as_bytes()!=meta {return guard("BACKUP_MANIFEST");}
    exact(dir,&expected(&entries,true))?;
    Ok(BackupReceipt{manifest_sha256:digest,files:entries.len()})
}
pub fn validate_backup(path:&Path)->StoreResult<BackupReceipt> {
    let _scope=OwnerScope::enter()?;
    let dir=PrivateRoot::open(path)?;
    validate_inner(&dir)
}
pub fn create_backup(c:&mut FileCustody<'_>,root:&PrivateRoot,k:&str)->StoreResult<BackupReceipt> {
    create_inner(c,root,k,false)
}
fn create_inner(c:&mut FileCustody<'_>,root:&PrivateRoot,k:&str,interrupt:bool)->StoreResult<BackupReceipt> {
    let _scope=OwnerScope::enter()?;
    c.verify_boundary()?;
    if !id_ok(k) {return guard("BACKUP_ID");}
    dir_check(root)?;disjoint(&c.store.root,root)?;
    let dir=PrivateRoot::create_new(&root.path.join(format!("backup-{k}")))?;
    let source=Source{stages:&c.stages,manifests:&c.manifests,blobs:&c.blobs};
    let live=c.store.root.path.join(DB);
    let tx=c.store.db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    bound_db(&tx)?;
    write_new(&dir,SNAP,b"")?;
    {
        let reader=Connection::open_with_flags(&live,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        reader.busy_timeout(Duration::from_millis(1000))?;
        reader.execute("VACUUM INTO ?",[dir.path.join(SNAP).to_str().ok_or(StoreError::Guard("BACKUP_PATH"))?])?;
    }
    {
        // Flush the completed snapshot itself; VACUUM INTO alone is not a
        // durability promise. Refuse unsafe metadata before obtaining write access.
        let f=io(OpenOptions::new().read(true).write(true)
            .access_mode(0x80000000|0x40000000|READ_CONTROL|READ_ATTRIBUTES)
            .share_mode(0).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS).open(dir.path.join(SNAP)))?;
        check_info(&f,false)?;check_acl(&f,&dir.user,false)?;io(f.sync_all())?;
    }
    {let saved=snapshot(&dir)?;same_data(&tx,&saved)?;}
    let (meta,entries)=inventory(&dir,Some(&source))?;
    write_new(&dir,META,meta.as_bytes())?;
    let (actual,verified)=inventory(&dir,None)?;
    if actual!=meta||verified!=entries {return guard("BACKUP_MANIFEST");}
    exact(&dir,&expected(&entries,false))?;
    // Keep the live writer lock throughout verification. No completion marker
    // can be written by the child unless all prior checks succeeded.
    #[cfg(test)]
    if interrupt {std::process::exit(77);}
    write_new(&dir,DONE,marker(&hash(meta.as_bytes())).as_bytes())?;
    let receipt=validate_inner(&dir)?;
    tx.commit()?;
    c.verify_boundary()?;
    Ok(receipt)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Command,Stdio};
    use std::time::Instant;
    fn path(name:&str)->PathBuf {PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(name)}
    fn setup(name:&str)->(PrivateStore,PrivateRoot) {
        let mut s=PrivateStore::create_new(&path(&format!("backup-live-{name}")),0).unwrap();
        s.rename("rename",1,"Backup fixture",1).unwrap();
        let root=PrivateRoot::create_new(&path(&format!("backup-root-{name}"))).unwrap();
        {let mut c=FileCustody::open(&mut s,true).unwrap();
         for (k,b,ready) in [("one",b"shared".as_slice(),true),("two",b"shared".as_slice(),true),("pending",b"stage".as_slice(),false)] {
            c.prepare(k,b,&hash(b)).unwrap();if ready {c.reconcile(k).unwrap();}
         }}
        (s,root)
    }
    fn make(name:&str)->(PrivateStore,PrivateRoot,PathBuf,BackupReceipt) {
        let (mut s,root)=setup(name);
        let receipt=create_backup(&mut FileCustody::open(&mut s,false).unwrap(),&root,"one").unwrap();
        let p=root.path.join("backup-one");(s,root,p,receipt)
    }
    #[test] fn backup_preserves_snapshot_and_custody() {
        let (s,_root,p,r)=make("complete");
        assert_eq!(r.files,5);assert_eq!(validate_backup(&p).unwrap(),r);
        let bundle=PrivateRoot::open(&p).unwrap();
        let snap=snapshot(&bundle).unwrap();same_data(&s.db,&snap).unwrap();
        assert_eq!(snap.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Backup fixture");
        assert_eq!(snap.query_row("SELECT count(*) FROM custody_operation WHERE state='PREPARED'",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        drop(snap);s.close().unwrap();println!("PRIVATE_BACKUP_SNAPSHOT_VERIFIED");
    }
    #[test] fn rejects_existing_backup() {
        let (mut s,root,p,r)=make("existing");
        assert!(create_backup(&mut FileCustody::open(&mut s,false).unwrap(),&root,"one").is_err());
        assert_eq!(validate_backup(&p).unwrap(),r);s.close().unwrap();
    }
    #[test] fn rejects_corrupt_payload() {
        let (s,_root,p,_)=make("corrupt");
        fs::write(p.join("s-pending.stage"),b"bad").unwrap();assert!(validate_backup(&p).is_err());
        s.close().unwrap();
    }
    #[test] fn rejects_missing_payload() {
        let (s,_root,p,_)=make("missing");
        fs::remove_file(p.join("s-pending.stage")).unwrap();assert!(validate_backup(&p).is_err());s.close().unwrap();
    }
    #[test] fn rejects_marker_tampering() {
        let (s,_root,p,_)=make("marker");
        fs::write(p.join(DONE),b"{}").unwrap();assert!(matches!(validate_backup(&p),Err(StoreError::Guard("BACKUP_MARKER"))));s.close().unwrap();
    }
    #[test] fn rejects_extra_inventory() {
        let (s,_root,p,_)=make("extra");
        let bundle=PrivateRoot::open(&p).unwrap();write_new(&bundle,"extra",b"x").unwrap();
        assert!(matches!(validate_backup(&p),Err(StoreError::Guard("BACKUP_INVENTORY"))));s.close().unwrap();
    }
    #[test] fn refuses_unresolved_custody() {
        let (mut s,root)=setup("unknown");let mut c=FileCustody::open(&mut s,false).unwrap();
        fs::write(c.stages.path.join(FileCustody::stage("pending")),b"bad").unwrap();
        assert_eq!(c.reconcile("pending").unwrap().state,"UNKNOWN");
        assert!(matches!(create_backup(&mut c,&root,"one"),Err(StoreError::Guard("UNRESOLVED_CUSTODY"))));
        assert!(!root.path.join("backup-one").join(DONE).exists());
        drop(c);s.close().unwrap();println!("PRIVATE_BACKUP_UNRESOLVED_REJECTED");
    }
    #[test] fn refuses_orphan_source_inventory() {
        let (mut s,root)=setup("orphan");let mut c=FileCustody::open(&mut s,false).unwrap();
        write_new(&c.stages,"op-orphan.stage",b"orphan").unwrap();
        assert!(matches!(create_backup(&mut c,&root,"one"),Err(StoreError::Guard("BACKUP_INVENTORY"))));
        assert!(c.stages.path.join("op-orphan.stage").exists());assert!(!root.path.join("backup-one").join(DONE).exists());
        drop(c);s.close().unwrap();
    }
    #[test] fn refuses_overlapping_root() {
        let (mut s,_root)=setup("overlap");
        let nested=PrivateRoot::create_new(&s.root.path.join("nested")).unwrap();
        let mut c=FileCustody::open(&mut s,false).unwrap();
        assert!(matches!(create_backup(&mut c,&nested,"one"),Err(StoreError::Guard("BACKUP_SCOPE"))));
        assert!(!nested.path.join("backup-one").exists());drop(c);s.close().unwrap();
    }
    #[test] fn abrupt_before_completion() {
        let name="abrupt";
        if std::env::var_os("ACADEMIQ_BACKUP_CHILD").is_some() {
            let mut s=PrivateStore::open_existing(&path("backup-live-abrupt")).unwrap();
            let root=PrivateRoot::open(&path("backup-root-abrupt")).unwrap();
            let mut c=FileCustody::open(&mut s,false).unwrap();
            create_inner(&mut c,&root,"one",true).unwrap();panic!("backup interrupt not reached");
        }
        {let (s,_root)=setup(name);s.close().unwrap();}
        let log=fs::OpenOptions::new().write(true).create_new(true).open(path("backup-child.log")).unwrap();let err=log.try_clone().unwrap();
        let mut child=Command::new(std::env::current_exe().unwrap())
            .args(["--exact","private_path::private_store::file_custody::private_backup::tests::abrupt_before_completion","--nocapture"])
            .env("ACADEMIQ_BACKUP_CHILD","1").stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop {match child.try_wait(){
            Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();panic!("backup child deadline");}
        }};
        assert_eq!(status.code(),Some(77));
        let root=PrivateRoot::open(&path("backup-root-abrupt")).unwrap();let p=root.path.join("backup-one");
        assert!(p.join(META).is_file());assert!(!p.join(DONE).exists());assert!(validate_backup(&p).is_err());
        let mut s=PrivateStore::open_existing(&path("backup-live-abrupt")).unwrap();
        let receipt=create_backup(&mut FileCustody::open(&mut s,false).unwrap(),&root,"two").unwrap();
        assert_eq!(validate_backup(&root.path.join("backup-two")).unwrap(),receipt);assert!(!p.join(DONE).exists());
        s.close().unwrap();println!("PRIVATE_BACKUP_ABRUPT_VERIFIED child_code=77");
    }
}

// Isolated, sealed synthetic restore generations; no live activation.
#[path = "restore_staging.rs"]
pub mod restore_staging;
