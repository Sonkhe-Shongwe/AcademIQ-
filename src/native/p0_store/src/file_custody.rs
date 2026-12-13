//! Trusted single-writer synthetic file custody. No document selection,
//! parsing, source registration, cross-process lease, or power-loss claim.
use super::*;
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};
use std::{fs, io::{Read, Write}};

const MAX:usize=8*1024*1024;
const LIMIT:i64=1000;
const WORKSPACE:&str="p0-fixture";
const KIND:&str="FILE_PROMOTION";
#[link(name="kernel32")]
unsafe extern "system" {
    fn MoveFileExW(source:*const u16,target:*const u16,flags:u32)->i32;
}
fn hash(b:&[u8])->String {
    Sha256::digest(b).iter().map(|v|format!("{v:02x}")).collect::<Vec<_>>().join("")
}
// Restrict synthetic IDs to lowercase ASCII so case-insensitive Windows paths
// cannot alias distinct database receipts. Prefix generated filenames.
fn id_ok(s:&str)->bool {
    !s.is_empty() && s.len()<=96 && (s.as_bytes()[0].is_ascii_lowercase()||s.as_bytes()[0].is_ascii_digit())
        && s.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'-'||b==b'_')
}
fn digest_ok(s:&str)->bool {s.len()==64 && s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
fn io<T>(r:std::io::Result<T>)->StoreResult<T> {r.map_err(|_|StoreError::Guard("CUSTODY_IO"))}
fn dir_check(root:&PrivateRoot)->StoreResult<()> {
    check_acl(root._ancestors.last().ok_or(StoreError::Guard("PATH_OPEN"))?,&root.user,true)
}
fn write_new(root:&PrivateRoot,name:&str,bytes:&[u8])->StoreResult<()> {
    dir_check(root)?;
    let sd=descriptor(&private_sddl(&root.user,false)?)?;
    let attrs=security_attributes(&sd);
    let h=unsafe {CreateFileW(wide(&root.path.join(name))?.as_ptr(),
        0x40000000|READ_CONTROL|READ_ATTRIBUTES,0,&attrs,1,0x80,null_mut())};
    if h.is_null()||h as isize == -1 {return guard("CUSTODY_EXCLUSIVE_CREATE");}
    let mut file=unsafe {File::from_raw_handle(h)};
    check_info(&file,false)?;
    check_acl(&file,&root.user,false)?;
    io(file.write_all(bytes))?;
    io(file.sync_all())?;
    Ok(())
}
fn read_optional(root:&PrivateRoot,name:&str,max:usize)->StoreResult<Option<Vec<u8>>> {
    dir_check(root)?;
    let opened=OpenOptions::new().read(true)
        .access_mode(0x80000000|READ_ATTRIBUTES|READ_CONTROL)
        .share_mode(1).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS)
        .open(root.path.join(name));
    let mut f=match opened {
        Ok(f)=>f,
        Err(e) if e.raw_os_error()==Some(2)=>return Ok(None),
        Err(_)=>return guard("CUSTODY_FILE_OPEN"),
    };
    check_info(&f,false)?;
    check_acl(&f,&root.user,false)?;
    let len=io(f.metadata())?.len();
    if len>max as u64 {return guard("CUSTODY_FILE_LIMIT");}
    let mut bytes=Vec::with_capacity(len as usize);
    io((&mut f).take(max as u64+1).read_to_end(&mut bytes))?;
    if bytes.len() as u64!=len||io(f.metadata())?.len()!=len {return guard("CUSTODY_FILE_CHANGED");}
    Ok(Some(bytes))
}
fn required(root:&PrivateRoot,name:&str,max:usize)->StoreResult<Vec<u8>> {
    read_optional(root,name,max)?.ok_or(StoreError::Guard("CUSTODY_FILE_MISSING"))
}
#[derive(Debug,Clone,PartialEq,Eq)]
pub struct Observation { pub operation_id:String,pub state:String,pub attempt:i64,pub storage_key:Option<String> }
struct Row {kind:String,state:String,key:String,digest:String,attempt:i64}
struct Manifest {sha:String,len:usize}
impl Manifest {
    fn encode(&self,k:&str)->String {
        format!(r#"{{"version":1,"workspaceId":"p0-fixture","operationId":"{k}","sha256":"{}","byteLength":{}}}"#,self.sha,self.len)
    }
    fn parse(k:&str,bytes:&[u8])->StoreResult<Self> {
        let text=std::str::from_utf8(bytes).map_err(|_|StoreError::Guard("CUSTODY_MANIFEST"))?;
        let prefix=format!(r#"{{"version":1,"workspaceId":"p0-fixture","operationId":"{k}","sha256":""#);
        let (sha,tail)=text.strip_prefix(&prefix).and_then(|s|s.split_once(r#"","byteLength":"#))
            .ok_or(StoreError::Guard("CUSTODY_MANIFEST"))?;
        let len=tail.strip_suffix('}').and_then(|s|s.parse::<usize>().ok()).ok_or(StoreError::Guard("CUSTODY_MANIFEST"))?;
        let m=Self{sha:sha.to_owned(),len};
        if !digest_ok(&m.sha)||m.len==0||m.len>MAX||m.encode(k)!=text {return guard("CUSTODY_MANIFEST");}
        Ok(m)
    }
    fn verify(&self,b:&[u8])->StoreResult<()> {
        if b.len()!=self.len||hash(b)!=self.sha {return guard("CUSTODY_INTEGRITY");} Ok(())
    }
}

pub struct FileCustody<'a> {
    store:&'a mut PrivateStore, stages:PrivateRoot, manifests:PrivateRoot, blobs:PrivateRoot,
}
impl<'a> FileCustody<'a> {
    // Fresh initialization is separate from reopening; missing custody
    // directories on reopen are an error, not silently recreated.
    pub fn open(store:&'a mut PrivateStore,fresh:bool)->StoreResult<Self> {
        let _scope=OwnerScope::enter()?;
        if store.blocked {return guard("CUSTODY_RECONCILE_REQUIRED");}
        store.root.verify_database_family()?;
        verify_fixture(&store.db)?;
        if fresh {
            let count:i64=store.db.query_row("SELECT count(*) FROM custody_operation",[],|r|r.get(0))?;
            if count!=0 {return guard("CUSTODY_EXISTS");}
        }
        let open=|name:&str|{
            let p=store.root.path.join(name);
            if fresh {PrivateRoot::create_new(&p)} else {PrivateRoot::open(&p)}
        };
        let (stages,manifests,blobs)=(open("stages")?,open("manifests")?,open("blobs")?);
        Ok(Self{store,stages,manifests,blobs})
    }
    fn verify_boundary(&self)->StoreResult<()> {
        if self.store.blocked {return guard("CUSTODY_RECONCILE_REQUIRED");}
        self.store.root.verify_database_family()?;
        for root in [&self.stages,&self.manifests,&self.blobs] {dir_check(root)?;}
        verify_fixture(&self.store.db)
    }
    fn stage(k:&str)->String {format!("op-{k}.stage")}
    fn manifest_name(k:&str)->String {format!("op-{k}.json")}
    fn blob(m:&Manifest)->String {format!("{}.blob",m.sha)}
    fn row(&self,k:&str)->StoreResult<Option<Row>> {
        if !id_ok(k) {return guard("CUSTODY_ID");}
        Ok(self.store.db.query_row("SELECT kind,state,private_manifest_key,manifest_digest,attempt FROM custody_operation WHERE workspace_id=? AND id=?",
            params![WORKSPACE,k],|r|Ok(Row{kind:r.get(0)?,state:r.get(1)?,key:r.get(2)?,digest:r.get(3)?,attempt:r.get(4)?})).optional()?)
    }
    fn manifest(&self,k:&str,r:&Row)->StoreResult<Manifest> {
        if r.kind!=KIND||r.key!=k||!digest_ok(&r.digest)||
            !matches!((r.state.as_str(),r.attempt),("PREPARED",0)|("ISSUED",1)|("RECONCILED",1)) {return guard("CUSTODY_RECEIPT");}
        let b=required(&self.manifests,&Self::manifest_name(k),1024)?;
        if hash(&b)!=r.digest {return guard("CUSTODY_MANIFEST_HASH");}
        Manifest::parse(k,&b)
    }
    fn advance(&mut self,k:&str,r:&Row,next:&str)->StoreResult<()> {
        let attempt=if next=="ISSUED" {1} else {r.attempt};
        let tx=self.store.db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        if tx.execute("UPDATE custody_operation SET state=?,attempt=? WHERE id=? AND workspace_id=? AND kind=? AND state=? AND attempt=? AND private_manifest_key=? AND manifest_digest=?",
            params![next,attempt,k,WORKSPACE,KIND,r.state,r.attempt,r.key,r.digest])?!=1 {return guard("CUSTODY_CAS");}
        tx.commit()?;
        Ok(())
    }
    fn observation(k:&str,r:&Row,m:Option<&Manifest>)->Observation {
        Observation{operation_id:k.to_owned(),state:r.state.clone(),attempt:r.attempt,
            storage_key:if r.state=="RECONCILED" {m.map(|v|v.sha.clone())} else {None}}
    }
    pub fn prepare(&mut self,k:&str,bytes:&[u8],expected:&str)->StoreResult<Observation> {
        let _scope=OwnerScope::enter()?;
        self.verify_boundary()?;
        if !id_ok(k)||bytes.is_empty()||bytes.len()>MAX||!digest_ok(expected)||hash(bytes)!=expected {return guard("CUSTODY_INPUT");}
        let m=Manifest{sha:expected.to_owned(),len:bytes.len()};
        if let Some(r)=self.row(k)? {
            if r.state=="UNKNOWN" {return guard("UNKNOWN_CUSTODY");}
            let prior=self.manifest(k,&r)?;
            if prior.sha!=m.sha||prior.len!=m.len {return guard("CUSTODY_MISMATCH");}
            if r.state=="PREPARED" {prior.verify(&required(&self.stages,&Self::stage(k),MAX)?)?;}
            if r.state=="RECONCILED" {return self.reconcile_inner(k,0);}
            return Ok(Self::observation(k,&r,Some(&prior)));
        }
        let count:i64=self.store.db.query_row("SELECT count(*) FROM custody_operation",[],|r|r.get(0))?;
        if count>=LIMIT {return guard("CUSTODY_LIMIT");}
        if read_optional(&self.stages,&Self::stage(k),MAX)?.is_some()||read_optional(&self.manifests,&Self::manifest_name(k),1024)?.is_some() {return guard("ORPHAN_CUSTODY");}
        write_new(&self.stages,&Self::stage(k),bytes)?;
        m.verify(&required(&self.stages,&Self::stage(k),MAX)?)?;
        let encoded=m.encode(k);
        write_new(&self.manifests,&Self::manifest_name(k),encoded.as_bytes())?;
        let saved=required(&self.manifests,&Self::manifest_name(k),1024)?;
        if saved!=encoded.as_bytes() {return guard("CUSTODY_MANIFEST_HASH");}
        let tx=self.store.db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        tx.execute("INSERT INTO custody_operation VALUES(?,?,?,?,?,?,0)",params![k,WORKSPACE,KIND,"PREPARED",k,hash(&saved)])?;
        tx.commit()?;
        self.verify_boundary()?;
        let r=self.row(k)?.ok_or(StoreError::Guard("UNKNOWN_CUSTODY"))?;
        Ok(Self::observation(k,&r,Some(&m)))
    }
    fn promote(&self,k:&str,m:&Manifest)->StoreResult<()> {
        let stage=Self::stage(k);
        let dest=Self::blob(m);
        let source=read_optional(&self.stages,&stage,MAX)?;
        let target=read_optional(&self.blobs,&dest,MAX)?;
        if let Some(ref b)=source {m.verify(b)?;}
        if let Some(ref b)=target {m.verify(b)?;}
        if target.is_none() {
            if source.is_none() {return guard("CUSTODY_FILE_MISSING");}
            // Same-volume move only, no replacement or copy fallback.
            // WRITE_THROUGH is not a power-loss guarantee for directory entries.
            if unsafe {MoveFileExW(wide(&self.stages.path.join(&stage))?.as_ptr(),
                wide(&self.blobs.path.join(&dest))?.as_ptr(),8)}==0 {return guard("CUSTODY_MOVE");}
        }
        m.verify(&required(&self.blobs,&dest,MAX)?)?;
        // Content dedup: remove only our verified generated staging copy.
        if let Some(bytes)=read_optional(&self.stages,&stage,MAX)? {
            m.verify(&bytes)?;
            io(fs::remove_file(self.stages.path.join(&stage)))?;
        }
        m.verify(&required(&self.blobs,&dest,MAX)?)?;
        Ok(())
    }
    fn reconcile_inner(&mut self,k:&str,point:u8)->StoreResult<Observation> {
        self.verify_boundary()?;
        let mut r=self.row(k)?.ok_or(StoreError::Guard("UNKNOWN_CUSTODY"))?;
        if r.kind!=KIND||r.key!=k||!digest_ok(&r.digest) {return guard("CUSTODY_RECEIPT");}
        if r.state=="UNKNOWN" && (0..=1).contains(&r.attempt) {return Ok(Self::observation(k,&r,None));}
        if !matches!((r.state.as_str(),r.attempt),("PREPARED",0)|("ISSUED",1)|("RECONCILED",1)) {return guard("CUSTODY_RECEIPT");}
        // Mark only a valid scoped receipt UNKNOWN on observed file ambiguity.
        // Database transition failures propagate; never claim a completed move.
        let outcome=(||->StoreResult<Manifest>{
            let m=self.manifest(k,&r)?;
            if r.state=="RECONCILED" {
                m.verify(&required(&self.blobs,&Self::blob(&m),MAX)?)?;
                return Ok(m);
            }
            if r.state=="PREPARED" {
                m.verify(&required(&self.stages,&Self::stage(k),MAX)?)?;
                self.advance(k,&r,"ISSUED")?;
                r=self.row(k)?.ok_or(StoreError::Guard("UNKNOWN_CUSTODY"))?;
            }
            #[cfg(test)]
            if point==1 {std::process::exit(75);}
            self.promote(k,&m)?;
            #[cfg(test)]
            if point==2 {std::process::exit(76);}
            Ok(m)
        })();
        match outcome {
            Ok(m)=>{
                self.verify_boundary()?;
                if r.state=="ISSUED" {self.advance(k,&r,"RECONCILED")?;}
                self.verify_boundary()?;
                let r=self.row(k)?.ok_or(StoreError::Guard("UNKNOWN_CUSTODY"))?;
                Ok(Self::observation(k,&r,Some(&m)))
            },
            Err(e @ StoreError::Guard("CUSTODY_CAS"|"UNKNOWN_CUSTODY"))=>Err(e),
            Err(StoreError::Guard(_))=>{
                self.verify_boundary()?;
                let current=self.row(k)?.ok_or(StoreError::Guard("UNKNOWN_CUSTODY"))?;
                if current.state!="UNKNOWN" {self.advance(k,&current,"UNKNOWN")?;}
                self.verify_boundary()?;
                let row=self.row(k)?.ok_or(StoreError::Guard("UNKNOWN_CUSTODY"))?;
                Ok(Self::observation(k,&row,None))
            },
            Err(e)=>Err(e)
        }
    }
    pub fn reconcile(&mut self,k:&str)->StoreResult<Observation> {
        let _scope=OwnerScope::enter()?;
        self.reconcile_inner(k,0)
    }
    fn ids(&self)->StoreResult<Vec<String>> {
        let mut stmt=self.store.db.prepare("SELECT id FROM custody_operation WHERE workspace_id=? ORDER BY id LIMIT 1001")?;
        let rows=stmt.query_map([WORKSPACE],|r|r.get::<_,String>(0))?.collect::<Result<Vec<_>,_>>()?;
        if rows.len()>LIMIT as usize||rows.iter().any(|s|!id_ok(s)) {return guard("CUSTODY_LIMIT");}
        Ok(rows)
    }
    pub fn recover(&mut self)->StoreResult<Vec<Observation>> {
        let _scope=OwnerScope::enter()?;
        self.verify_boundary()?;
        let ids=self.ids()?;
        ids.iter().map(|k|self.reconcile_inner(k,0)).collect()
    }
    pub fn orphans(&self)->StoreResult<Vec<String>> {
        let _scope=OwnerScope::enter()?;
        self.verify_boundary()?;
        let ids=self.ids()?;
        let mut out=Vec::new();
        for (root,ext) in [(&self.stages,".stage"),(&self.manifests,".json")] {
            for (index,entry) in io(fs::read_dir(&root.path))?.enumerate() {
                if index>=LIMIT as usize {return guard("CUSTODY_LIMIT");}
                let name=io(entry)?.file_name().into_string().map_err(|_|StoreError::Guard("CUSTODY_FILENAME"))?;
                let known=name.strip_prefix("op-").and_then(|s|s.strip_suffix(ext)).is_some_and(|s|ids.iter().any(|k|k==s));
                if !known {out.push(name);}
            }
        }
        out.sort();
        Ok(out)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{path::PathBuf,process::{Command,Stdio},time::{Duration,Instant}};
    fn fixture(name:&str)->PathBuf {PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner")).join(name)}
    fn make(name:&str)->PrivateStore {PrivateStore::create_new(&fixture(name),0).unwrap()}
    fn prepared(c:&mut FileCustody<'_>,k:&str)->Observation {
        c.prepare(k,b"synthetic document",&hash(b"synthetic document")).unwrap()
    }
    #[test] fn promotion_and_replay() {
        let mut s=make("promotion-replay");
        let mut c=FileCustody::open(&mut s,true).unwrap();
        let p=prepared(&mut c,"one"); assert_eq!((p.state.as_str(),p.attempt),("PREPARED",0));assert!(p.storage_key.is_none());
        let r=c.reconcile("one").unwrap();
        assert_eq!((r.state.as_str(),r.attempt),("RECONCILED",1));assert_eq!(r.storage_key.as_deref(),Some(hash(b"synthetic document").as_str()));
        assert_eq!(prepared(&mut c,"one"),r);assert_eq!(c.reconcile("one").unwrap(),r);
        assert!(!c.stages.path.join(FileCustody::stage("one")).exists());
        let count:i64=c.store.db.query_row("SELECT count(*) FROM operation_receipt",[],|r|r.get(0)).unwrap();
        assert_eq!(count,0);
        drop(c);s.close().unwrap();
        let mut s=PrivateStore::open_existing(&fixture("promotion-replay")).unwrap();
        let mut c=FileCustody::open(&mut s,false).unwrap();assert_eq!(c.recover().unwrap(),vec![r]);
        drop(c);s.close().unwrap();
        println!("PRIVATE_PROMOTION_REPLAY_VERIFIED");
    }
    #[test] fn deduplicates_content_without_merging_receipts() {
        let mut s=make("promotion-dedup");let mut c=FileCustody::open(&mut s,true).unwrap();
        prepared(&mut c,"one");prepared(&mut c,"two");
        let a=c.reconcile("one").unwrap();let b=c.reconcile("two").unwrap();
        assert_eq!(a.storage_key,b.storage_key);assert_ne!(a.operation_id,b.operation_id);
        assert_eq!(fs::read_dir(&c.blobs.path).unwrap().count(),1);
        assert_eq!(fs::read_dir(&c.stages.path).unwrap().count(),0);
        drop(c);s.close().unwrap();
    }
    #[test] fn rejects_invalid_and_changed_input() {
        let mut s=make("promotion-input");let mut c=FileCustody::open(&mut s,true).unwrap();
        for k in ["../bad","UPPER","a:stream",""] {assert!(c.prepare(k,b"x",&hash(b"x")).is_err());}
        assert!(c.prepare("bad",b"x",&hash(b"y")).is_err());
        assert!(c.prepare("empty",b"",&hash(b"")).is_err());
        prepared(&mut c,"one");
        assert!(matches!(c.prepare("one",b"changed",&hash(b"changed")),Err(StoreError::Guard("CUSTODY_MISMATCH"))));
        assert_eq!(c.ids().unwrap(),vec!["one".to_owned()]);
        drop(c);s.close().unwrap();
    }
    #[test] fn corrupt_stage_terminal_unknown() {
        let mut s=make("promotion-corrupt");let mut c=FileCustody::open(&mut s,true).unwrap();
        prepared(&mut c,"one");fs::write(c.stages.path.join(FileCustody::stage("one")),b"changed").unwrap();
        let r=c.reconcile("one").unwrap();assert_eq!(r.state,"UNKNOWN");assert!(r.storage_key.is_none());assert_eq!(c.reconcile("one").unwrap(),r);
        assert!(c.stages.path.join(FileCustody::stage("one")).exists());assert!(prepared_unknown(&mut c));
        drop(c);s.close().unwrap();
    }
    fn prepared_unknown(c:&mut FileCustody<'_>)->bool {matches!(c.prepare("one",b"synthetic document",&hash(b"synthetic document")),Err(StoreError::Guard("UNKNOWN_CUSTODY")))}
    #[test] fn conflicting_destination_preserved() {
        let mut s=make("promotion-conflict");let mut c=FileCustody::open(&mut s,true).unwrap();prepared(&mut c,"one");
        let name=format!("{}.blob",hash(b"synthetic document"));
        write_new(&c.blobs,&name,b"wrong").unwrap();
        let r=c.reconcile("one").unwrap();assert_eq!((r.state.as_str(),r.attempt),("UNKNOWN",1));
        assert_eq!(fs::read(c.blobs.path.join(name)).unwrap(),b"wrong");
        assert!(c.stages.path.join(FileCustody::stage("one")).exists());
        drop(c);s.close().unwrap();println!("PRIVATE_PROMOTION_CONFLICT_REJECTED");
    }
    #[test] fn rejects_tampered_manifest() {
        let mut s=make("promotion-manifest");let mut c=FileCustody::open(&mut s,true).unwrap();prepared(&mut c,"one");
        fs::write(c.manifests.path.join(FileCustody::manifest_name("one")),b"{}").unwrap();
        let r=c.reconcile("one").unwrap();assert_eq!(r.state,"UNKNOWN");assert!(r.storage_key.is_none());
        drop(c);s.close().unwrap();
    }
    fn abrupt(point:u8,name:&str) {
        let p=fixture(if point==1 {"promotion-crash-issued"} else {"promotion-crash-moved"});
        if let Some(mode)=std::env::var_os("ACADEMIQ_CUSTODY_CHILD") {
            assert_eq!(mode.to_str(),Some(if point==1 {"issued"}else{"moved"}));
            let mut s=PrivateStore::open_existing(&p).unwrap();let mut c=FileCustody::open(&mut s,false).unwrap();
            let _scope=OwnerScope::enter().unwrap();
            c.reconcile_inner("one",point).unwrap();panic!("crash point not reached");
        }
        {let mut s=PrivateStore::create_new(&p,0).unwrap();let mut c=FileCustody::open(&mut s,true).unwrap();prepared(&mut c,"one");drop(c);s.close().unwrap();}
        let child_log=fixture(if point==1 {"promotion-child-issued.log"}else{"promotion-child-moved.log"});
        let log=fs::OpenOptions::new().write(true).create_new(true).open(child_log).unwrap();let err=log.try_clone().unwrap();
        let mut child=Command::new(std::env::current_exe().unwrap()).args(["--exact",name,"--nocapture"])
            .env("ACADEMIQ_CUSTODY_CHILD",if point==1 {"issued"}else{"moved"}).stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop {match child.try_wait(){
            Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();panic!("custody child deadline");}
        }};
        let code=if point==1 {75}else{76};assert_eq!(status.code(),Some(code));
        let mut s=PrivateStore::open_existing(&p).unwrap();let mut c=FileCustody::open(&mut s,false).unwrap();
        let r=c.row("one").unwrap().unwrap();assert_eq!((r.state.as_str(),r.attempt),("ISSUED",1));
        let dest=c.blobs.path.join(format!("{}.blob",hash(b"synthetic document")));
        assert_eq!(dest.exists(),point==2);assert_eq!(c.stages.path.join(FileCustody::stage("one")).exists(),point==1);
        let results=c.recover().unwrap();assert_eq!(results.len(),1);assert_eq!((results[0].state.as_str(),results[0].attempt),("RECONCILED",1));
        assert_eq!(fs::read(dest).unwrap(),b"synthetic document");
        drop(c);s.close().unwrap();println!("PRIVATE_PROMOTION_ABRUPT_VERIFIED point={point} child_code={code}");
    }
    #[test] fn abrupt_after_issue() {abrupt(1,"private_path::private_store::file_custody::tests::abrupt_after_issue");}
    #[test] fn abrupt_after_move() {abrupt(2,"private_path::private_store::file_custody::tests::abrupt_after_move");}
    #[test] fn preserves_orphans() {
        let mut s=make("promotion-orphan");let mut c=FileCustody::open(&mut s,true).unwrap();
        write_new(&c.stages,"op-orphan.stage",b"orphan").unwrap();
        assert_eq!(c.orphans().unwrap(),vec!["op-orphan.stage".to_owned()]);
        assert!(matches!(c.prepare("orphan",b"orphan",&hash(b"orphan")),Err(StoreError::Guard("ORPHAN_CUSTODY"))));
        assert_eq!(fs::read(c.stages.path.join("op-orphan.stage")).unwrap(),b"orphan");drop(c);s.close().unwrap();
    }
    #[test] fn rejects_hardlinked_stage() {
        let mut s=make("promotion-link");let mut c=FileCustody::open(&mut s,true).unwrap();prepared(&mut c,"one");
        fs::hard_link(c.stages.path.join(FileCustody::stage("one")),c.stages.path.join("alias")).unwrap();
        let r=c.reconcile("one").unwrap();assert_eq!(r.state,"UNKNOWN");assert!(r.storage_key.is_none());
        assert!(c.stages.path.join("alias").exists());drop(c);s.close().unwrap();
    }
}

// Trusted synthetic backup bundle adapter.
#[path = "private_backup.rs"]
pub mod private_backup;

// Trusted v16 Windows file custody primitives; no controller binding yet.
#[path = "v16_private_files.rs"]
pub(crate) mod v16_private_files;
