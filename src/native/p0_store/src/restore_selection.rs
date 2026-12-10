//! Synthetic sealed-generation selection journal. No live store activation.
//! Serialized cooperative callers, explicit replacement confirmation and CAS epoch.
//! No hostile same-user mutation, worker quiescence or power-loss claim.
use super::*;
const LEASE:&str="lease";
const ZERO:&str="0000000000000000000000000000000000000000000000000000000000000000";
const MAX_EPOCH:u32=999;

#[derive(Debug,Clone,PartialEq,Eq)]
pub struct Selection {pub epoch:u32,pub generation:String,pub manifest_sha256:String}
#[derive(Debug,Clone,PartialEq,Eq)]
struct Record {op:String,prior:String,selection:Selection}
impl Record {
    fn encode(&self)->String {
        format!("1|p0-fixture|{}|{}|{}|{}|{}\n",self.selection.epoch,self.op,self.prior,self.selection.generation,self.selection.manifest_sha256)
    }
    fn parse(bytes:&[u8])->StoreResult<Self> {
        let s=std::str::from_utf8(bytes).map_err(|_|StoreError::Guard("SELECTION_RECORD"))?;
        let fields:Vec<_>=s.strip_suffix('\n').ok_or(StoreError::Guard("SELECTION_RECORD"))?.split('|').collect();
        if fields.len()!=7||fields[0]!="1"||fields[1]!=WORKSPACE||!id_ok(fields[3])||
            !digest_ok(fields[4])||!id_ok(fields[5])||!digest_ok(fields[6]) {return guard("SELECTION_RECORD");}
        let epoch:u32=fields[2].parse().map_err(|_|StoreError::Guard("SELECTION_RECORD"))?;
        if epoch==0||epoch>MAX_EPOCH {return guard("SELECTION_RECORD");}
        let r=Self{op:fields[3].to_owned(),prior:fields[4].to_owned(),selection:Selection{
            epoch,generation:fields[5].to_owned(),manifest_sha256:fields[6].to_owned()}};
        if r.encode()!=s {return guard("SELECTION_RECORD");}Ok(r)
    }
    fn digest(&self)->String {hash(self.encode().as_bytes())}
}
fn commit_name(epoch:u32)->String {format!("commit-{epoch:04}.rec")}
fn intent_name(op:&str)->String {format!("intent-{op}.rec")}
pub struct SelectionJournal<'a> {root:&'a PrivateRoot,dir:PrivateRoot,_lease:File}
impl<'a> SelectionJournal<'a> {
    pub fn open(root:&'a PrivateRoot,fresh:bool)->StoreResult<Self> {
        let _scope=OwnerScope::enter()?;
        dir_check(root)?;
        let p=root.path.join("selection");
        let dir=if fresh {PrivateRoot::create_new(&p)?}else{PrivateRoot::open(&p)?};
        if fresh {write_new(&dir,LEASE,b"")?;}
        // Non-inheritable, exclusive share mode; cooperative second process
        // cannot read or mutate journal through this API while held.
        let lease=OpenOptions::new().read(true)
            .access_mode(0x80000000|READ_ATTRIBUTES|READ_CONTROL)
            .share_mode(0).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS)
            .open(dir.path.join(LEASE)).map_err(|_|StoreError::Guard("SELECTION_LEASE"))?;
        check_info(&lease,false)?;check_acl(&lease,&dir.user,false)?;
        if io(lease.metadata())?.len()!=0 {return guard("SELECTION_LEASE");}
        let j=Self{root,dir,_lease:lease};
        j.history()?;Ok(j)
    }
    fn history(&self)->StoreResult<Vec<Record>> {
        dir_check(self.root)?;dir_check(&self.dir)?;
        check_info(&self._lease,false)?;check_acl(&self._lease,&self.dir.user,false)?;
        let all=names(&self.dir)?;
        if !all.contains(LEASE)||all.len()>2000 {return guard("SELECTION_JOURNAL");}
        let mut commits=Vec::new();
        for name in all {
            if name==LEASE {continue;}
            if name.starts_with("commit-") {commits.push(name);}
            else if !name.strip_prefix("intent-").and_then(|n|n.strip_suffix(".rec")).is_some_and(id_ok) {return guard("SELECTION_JOURNAL");}
        }
        if commits.len()>MAX_EPOCH as usize {return guard("SELECTION_LIMIT");}
        let mut rows:Vec<Record>=Vec::new();let mut seen=BTreeSet::new();
        for (i,name) in commits.iter().enumerate() {
            if *name!=commit_name(i as u32+1) {return guard("SELECTION_JOURNAL");}
            let r=Record::parse(&required(&self.dir,name,2048)?)?;
            let prior=rows.last();
            let expected=prior.map(|p|p.digest()).unwrap_or_else(||ZERO.to_owned());
            if r.selection.epoch!=i as u32+1||r.prior!=expected||!seen.insert(r.op.clone())||
                prior.is_some_and(|p|p.selection.generation==r.selection.generation) {return guard("SELECTION_JOURNAL");}
            rows.push(r);
        }
        Ok(rows)
    }
    fn verify(&self,r:&Selection)->StoreResult<()> {
        let proof=Tree::open(self.root,&r.generation,false)?.validate(&r.generation)?;
        if proof.manifest_sha256!=r.manifest_sha256 {return guard("SELECTION_DIGEST");}Ok(())
    }
    pub fn current(&self)->StoreResult<Option<Selection>> {
        let _scope=OwnerScope::enter()?;
        self.current_inner()
    }
    fn current_inner(&self)->StoreResult<Option<Selection>> {
        let rows=self.history()?;
        if let Some(r)=rows.last(){self.verify(&r.selection)?;Ok(Some(r.selection.clone()))}else{Ok(None)}
    }
    pub fn select(&mut self,op:&str,expected:Option<&Selection>,target:&RestoreReceipt,confirmed:bool)->StoreResult<Selection> {
        self.select_inner(op,expected,target,confirmed,0)
    }
    fn select_inner(&mut self,op:&str,expected:Option<&Selection>,target:&RestoreReceipt,confirmed:bool,point:u8)->StoreResult<Selection> {
        let _scope=OwnerScope::enter()?;
        if !confirmed||!id_ok(op)||!id_ok(&target.generation)||!digest_ok(&target.manifest_sha256) {return guard("SELECTION_CONFIRMATION");}
        let rows=self.history()?;
        let current=rows.last().map(|r|&r.selection);
        if let Some(r)=current {self.verify(r)?;}
        if let Some((i,r))=rows.iter().enumerate().find(|(_,r)|r.op==op) {
            let prior=i.checked_sub(1).map(|n|&rows[n].selection);
            if expected!=prior||r.selection.generation!=target.generation||r.selection.manifest_sha256!=target.manifest_sha256 {return guard("SELECTION_MISMATCH");}
            if i+1!=rows.len() {return guard("STALE_SELECTION");}
            return Ok(r.selection.clone());
        }
        if current!=expected||current.is_some_and(|r|r.generation==target.generation) {return guard("STALE_SELECTION");}
        let epoch=rows.len() as u32+1;
        if epoch>MAX_EPOCH {return guard("SELECTION_LIMIT");}
        let selection=Selection{epoch,generation:target.generation.clone(),manifest_sha256:target.manifest_sha256.clone()};
        self.verify(&selection)?;
        let rec=Record{op:op.to_owned(),prior:rows.last().map(|r|r.digest()).unwrap_or_else(||ZERO.to_owned()),selection};
        let encoded=rec.encode();
        let intent=intent_name(op);let dest=commit_name(epoch);
        match read_optional(&self.dir,&intent,2048)? {
            Some(b) if b==encoded.as_bytes()=>(),
            Some(_)=>return guard("SELECTION_MISMATCH"),
            None=>write_new(&self.dir,&intent,encoded.as_bytes())?,
        }
        if required(&self.dir,&intent,2048)?!=encoded.as_bytes(){return guard("SELECTION_MISMATCH");}
        #[cfg(test)]
        if point==1 {std::process::exit(79);}
        // Recheck prior chain and target before the only commit boundary.
        if self.history()?!=rows {return guard("SELECTION_CONFLICT");}
        self.verify(&rec.selection)?;
        if unsafe {MoveFileExW(wide(&self.dir.path.join(&intent))?.as_ptr(),
            wide(&self.dir.path.join(&dest))?.as_ptr(),8)}==0 {return guard("SELECTION_MOVE");}
        #[cfg(test)]
        if point==2 {std::process::exit(80);}
        let result=self.current_inner()?.ok_or(StoreError::Guard("SELECTION_JOURNAL"))?;
        if result!=rec.selection {return guard("SELECTION_CONFLICT");}
        Ok(result)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Command,Stdio};
    use std::time::Instant;
    fn path(name:&str)->PathBuf {PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(name)}
    fn setup(name:&str)->(PrivateRoot,RestoreReceipt,RestoreReceipt) {
        let mut s=PrivateStore::create_new(&path(&format!("selection-live-{name}")),0).unwrap();
        let b=PrivateRoot::create_new(&path(&format!("selection-backups-{name}"))).unwrap();
        let r=PrivateRoot::create_new(&path(&format!("selection-root-{name}"))).unwrap();
        {
            let mut c=FileCustody::open(&mut s,true).unwrap();
            create_backup(&mut c,&b,"one").unwrap();
        }
        s.rename("change",1,"Second snapshot",1).unwrap();
        create_backup(&mut FileCustody::open(&mut s,false).unwrap(),&b,"two").unwrap();
        s.close().unwrap();
        let a=stage_restore(&b.path.join("backup-one"),&r,"one").unwrap();
        let z=stage_restore(&b.path.join("backup-two"),&r,"two").unwrap();
        (r,a,z)
    }
    #[test] fn select_and_replay() {
        let (r,a,b)=setup("replay");let mut j=SelectionJournal::open(&r,true).unwrap();
        assert_eq!(j.current().unwrap(),None);
        let first=j.select("one",None,&a,true).unwrap();assert_eq!(first.epoch,1);
        assert_eq!(j.select("one",None,&a,true).unwrap(),first);
        let second=j.select("two",Some(&first),&b,true).unwrap();assert_eq!(second.epoch,2);
        drop(j);let j=SelectionJournal::open(&r,false).unwrap();assert_eq!(j.current().unwrap(),Some(second));
        assert_eq!(validate_generation(&r,"one").unwrap(),a);
        assert_eq!(validate_generation(&r,"two").unwrap(),b);
        println!("PRIVATE_SELECTION_REPLAY_VERIFIED");
    }
    #[test] fn confirmation_and_digest_required() {
        let (r,a,_)=setup("confirm");let mut j=SelectionJournal::open(&r,true).unwrap();
        assert!(matches!(j.select("one",None,&a,false),Err(StoreError::Guard("SELECTION_CONFIRMATION"))));
        let mut bad=a.clone();bad.manifest_sha256=ZERO.to_owned();
        assert!(matches!(j.select("one",None,&bad,true),Err(StoreError::Guard("SELECTION_DIGEST"))));
        assert_eq!(j.current().unwrap(),None);
    }
    #[test] fn stale_epoch_rejected() {
        let (r,a,b)=setup("stale");let mut j=SelectionJournal::open(&r,true).unwrap();
        let first=j.select("one",None,&a,true).unwrap();
        assert!(matches!(j.select("two",None,&b,true),Err(StoreError::Guard("STALE_SELECTION"))));
        let second=j.select("two",Some(&first),&b,true).unwrap();
        assert!(matches!(j.select("one",None,&a,true),Err(StoreError::Guard("STALE_SELECTION"))));
        assert_eq!(j.current().unwrap(),Some(second));println!("PRIVATE_SELECTION_STALE_REJECTED");
    }
    #[test] fn changed_replay_rejected() {
        let (r,a,b)=setup("changed");let mut j=SelectionJournal::open(&r,true).unwrap();
        let first=j.select("one",None,&a,true).unwrap();
        assert!(matches!(j.select("one",None,&b,true),Err(StoreError::Guard("SELECTION_MISMATCH"))));
        assert_eq!(j.current().unwrap(),Some(first));
    }
    #[test] fn cooperative_lease_exclusive() {
        let (r,_,_)=setup("lease");let j=SelectionJournal::open(&r,true).unwrap();
        assert!(matches!(SelectionJournal::open(&r,false),Err(StoreError::Guard("SELECTION_LEASE"))));
        drop(j);assert!(SelectionJournal::open(&r,false).is_ok());
    }
    #[test] fn rejects_tampered_generation() {
        let (r,a,_)=setup("tamper");let mut j=SelectionJournal::open(&r,true).unwrap();
        j.select("one",None,&a,true).unwrap();
        fs::write(r.path.join("generation-one").join(READY),b"bad").unwrap();
        assert!(j.current().is_err());
    }
    #[test] fn rejects_journal_gap() {
        let (r,a,b)=setup("gap");let mut j=SelectionJournal::open(&r,true).unwrap();
        let first=j.select("one",None,&a,true).unwrap();j.select("two",Some(&first),&b,true).unwrap();
        fs::rename(j.dir.path.join(commit_name(1)),j.dir.path.join(commit_name(3))).unwrap();
        assert!(j.current().is_err());
    }
    #[test] fn incomplete_intent_never_selects() {
        let (r,a,_)=setup("intent");let mut j=SelectionJournal::open(&r,true).unwrap();
        write_new(&j.dir,&intent_name("one"),b"partial").unwrap();
        assert_eq!(j.current().unwrap(),None);
        assert!(matches!(j.select("one",None,&a,true),Err(StoreError::Guard("SELECTION_MISMATCH"))));
        assert_eq!(required(&j.dir,&intent_name("one"),2048).unwrap(),b"partial");
    }
    fn abrupt(point:u8,name:&str) {
        let suffix=if point==1 {"before"}else{"after"};
        if std::env::var_os("ACADEMIQ_SELECTION_CHILD").is_some() {
            let root=PrivateRoot::open(&path(&format!("selection-root-{suffix}"))).unwrap();
            let a=validate_generation(&root,"two").unwrap();let mut j=SelectionJournal::open(&root,false).unwrap();
            let prev=j.current().unwrap().unwrap();j.select_inner("two",Some(&prev),&a,true,point).unwrap();
            panic!("selection interruption not reached");
        }
        let (r,a,b)=setup(suffix);
        let prior={let mut j=SelectionJournal::open(&r,true).unwrap();j.select("one",None,&a,true).unwrap()};
        let log=fs::OpenOptions::new().write(true).create_new(true).open(path(&format!("selection-child-{suffix}.log"))).unwrap();
        let err=log.try_clone().unwrap();
        let mut child=Command::new(std::env::current_exe().unwrap()).args(["--exact",name,"--nocapture"])
            .env("ACADEMIQ_SELECTION_CHILD","1").stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop {match child.try_wait(){
            Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();panic!("selection child deadline");}
        }};
        let code=if point==1 {79}else{80};assert_eq!(status.code(),Some(code));
        let mut j=SelectionJournal::open(&r,false).unwrap();
        let selected=j.current().unwrap().unwrap();
        assert_eq!(selected.epoch,if point==1 {1}else{2});
        assert_eq!(selected.generation,if point==1 {"one"}else{"two"});
        let final_selection=j.select("two",Some(&prior),&b,true).unwrap();
        assert_eq!(final_selection.epoch,2);assert_eq!(j.current().unwrap(),Some(final_selection));
        assert_eq!(validate_generation(&r,"one").unwrap(),a);
        println!("PRIVATE_SELECTION_ABRUPT_VERIFIED point={point} child_code={code}");
    }
    #[test] fn abrupt_before_commit() {abrupt(1,"private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::tests::abrupt_before_commit");}
    #[test] fn abrupt_after_commit() {abrupt(2,"private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::tests::abrupt_after_commit");}
}

// Writable synthetic activation coordinator, preserving sealed generations.
#[path = "restore_activation.rs"]
pub mod restore_activation;
