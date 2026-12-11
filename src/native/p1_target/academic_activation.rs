//! EV-0138: bounded writable synthetic restore with a cooperative Windows
//! lease, append-only selected epochs and reminder high-water fencing.
//! Trusted core; no native scheduler, renderer paths, or power-loss claim.
use super::*;
const LEASE:&str="lease";
const BINDING:&str="activation.rec";
const ZERO:&str="0000000000000000000000000000000000000000000000000000000000000000";
const MAX_EPOCH:u32=100;
fn digest_ok(s:&str)->bool{s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct AcademicSelection{pub epoch:u32,pub generation:String,pub manifest_sha256:String}
#[derive(Clone,Debug,PartialEq,Eq)]
struct Record{selection:AcademicSelection,op:String,prior:String,preserved:String,water:i64}
impl Record{
    fn encode(&self)->String{format!("1|p1-fixture|{}|{}|{}|{}|{}|{}|{}\n",self.selection.epoch,self.op,self.prior,self.selection.generation,self.selection.manifest_sha256,self.preserved,self.water)}
    fn digest(&self)->String{hash(self.encode().as_bytes())}
    fn parse(b:&[u8])->StoreResult<Self>{
        let t=std::str::from_utf8(b).map_err(|_|StoreError::Guard("ACTIVATION_RECORD"))?;
        let f:Vec<_>=t.strip_suffix('\n').ok_or(StoreError::Guard("ACTIVATION_RECORD"))?.split('|').collect();
        if f.len()!=9||f[0]!="1"||f[1]!="p1-fixture"||!id_ok(f[3])||!id_ok(f[5])||![f[4],f[6],f[7]].iter().all(|v|digest_ok(v)){return guard("ACTIVATION_RECORD");}
        let epoch:u32=f[2].parse().map_err(|_|StoreError::Guard("ACTIVATION_RECORD"))?;
        let water:i64=f[8].parse().map_err(|_|StoreError::Guard("ACTIVATION_RECORD"))?;
        if !(1..=MAX_EPOCH).contains(&epoch)||!(2..=2147483647).contains(&water){return guard("ACTIVATION_RECORD");}
        let r=Self{selection:AcademicSelection{epoch,generation:f[5].to_owned(),manifest_sha256:f[6].to_owned()},op:f[3].to_owned(),prior:f[4].to_owned(),preserved:f[7].to_owned(),water};
        if r.encode()!=t{return guard("ACTIVATION_RECORD");}Ok(r)
    }
    fn command(&self)->String{format!("restore-{}",hash(format!("p1-fixture|{}|{}|{}",self.selection.epoch,self.op,self.selection.manifest_sha256).as_bytes()))}
}
fn commit_name(e:u32)->String{format!("commit-{e:04}.rec")}
fn intent_name(op:&str)->String{format!("intent-{op}.rec")}
pub struct AcademicController{
    active:Option<AcademicStore>,selected:Option<Record>,
    root:PrivateRoot,generations:PrivateRoot,journal:PrivateRoot,preserved:PrivateRoot,
    lease:File,blocked:bool,
}
impl AcademicController{
    pub fn open(base:&Path,generations:&Path,fresh:bool)->StoreResult<Self>{
        let mut c={
            let _scope=OwnerScope::enter()?;
            let root=PrivateRoot::open(base)?;let generations=PrivateRoot::open(generations)?;disjoint(&root,&generations)?;
            let open=|n:&str|if fresh{PrivateRoot::create_new(&root.path.join(n))}else{PrivateRoot::open(&root.path.join(n))};
            let journal=open("journal")?;let preserved=open("preserved")?;
            if fresh{write_new(&journal,LEASE,b"")?;}
            let lease=OpenOptions::new().read(true).access_mode(0x80000000|READ_ATTRIBUTES|READ_CONTROL)
                .share_mode(0).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS)
                .open(journal.path.join(LEASE)).map_err(|_|StoreError::Guard("ACTIVATION_LEASE"))?;
            check_info(&lease,false)?;check_acl(&lease,&journal.user,false)?;
            if io(lease.metadata())?.len()!=0{return guard("ACTIVATION_LEASE");}
            Self{active:None,selected:None,root,generations,journal,preserved,lease,blocked:false}
        };
        let rows=c.history()?;
        if let Some(rec)=rows.last(){c.active=Some(c.open_active(rec)?);c.selected=Some(rec.clone());}
        Ok(c)
    }
    // Caller holds the token scope for inner filesystem validation.
    fn history_inner(&self)->StoreResult<Vec<Record>>{
        dir_check(&self.root)?;dir_check(&self.journal)?;
        check_info(&self.lease,false)?;check_acl(&self.lease,&self.journal.user,false)?;
        let all=names(&self.journal)?;
        if !all.contains(LEASE)||all.len()>1000{return guard("ACTIVATION_JOURNAL");}
        let mut commits=Vec::new();
        for n in all{
            if n==LEASE{continue;}
            if n.starts_with("commit-"){commits.push(n);}
            else if !n.strip_prefix("intent-").and_then(|v|v.strip_suffix(".rec")).is_some_and(id_ok){return guard("ACTIVATION_JOURNAL");}
        }
        if commits.len()>MAX_EPOCH as usize{return guard("ACTIVATION_JOURNAL");}
        let mut rows:Vec<Record>=Vec::new();let mut seen=BTreeSet::new();
        for(i,n)in commits.iter().enumerate(){
            if *n!=commit_name(i as u32+1){return guard("ACTIVATION_JOURNAL");}
            let x=Record::parse(&required(&self.journal,n,2048)?)?;
            let prior=rows.last();let expected=prior.map(|p|p.digest()).unwrap_or_else(||ZERO.to_owned());
            if x.selection.epoch!=i as u32+1||x.prior!=expected||!seen.insert(x.op.clone())||
                prior.is_some_and(|p|x.water<=p.water||x.selection.generation==p.selection.generation)||
                (i==0)!=(x.preserved==ZERO){return guard("ACTIVATION_JOURNAL");}
            rows.push(x);
        }Ok(rows)
    }
    fn history(&self)->StoreResult<Vec<Record>>{let _scope=OwnerScope::enter()?;self.history_inner()}
    fn active_path(&self,r:&Record)->PathBuf{self.root.path.join(format!("active-{}",r.op))}
    fn generation(&self,k:&str)->PathBuf{self.generations.path.join(format!("generation-{k}"))}
    fn verify_selected(&self,r:&Record)->StoreResult<()>{
        let _scope=OwnerScope::enter()?;
        let source=PrivateRoot::open(&self.generation(&r.selection.generation))?;
        if validate_inner(&source,READY)?.manifest_sha256!=r.selection.manifest_sha256{return guard("SELECTION_DIGEST");}
        if r.preserved!=ZERO {
            let prior=PrivateRoot::open(&self.preserved.path.join(format!("backup-{}",r.op)))?;
            if validate_inner(&prior,COMPLETE)?.manifest_sha256!=r.preserved{return guard("ACTIVATION_BACKUP");}
            let db=snapshot(&prior)?;if academic_lifecycle::view(&db)?.reminder_generation>=r.water{return guard("ACTIVATION_WATER");}
        }
        let dir=PrivateRoot::open(&self.active_path(r))?;
        if required(&dir,BINDING,2048)?!=r.encode().as_bytes(){return guard("ACTIVATION_BINDING");}
        Ok(())
    }
    fn open_active(&self,r:&Record)->StoreResult<AcademicStore>{
        self.verify_selected(r)?;
        let mut store=AcademicStore::open_existing(&self.active_path(r))?;
        let check=store.guarded(|db|{
            let v=academic_lifecycle::view(db)?;
            let n:i64=db.query_row("SELECT count(*) FROM domain_event e JOIN operation_receipt r ON r.workspace_id=e.workspace_id AND r.command_id=e.command_id WHERE e.workspace_id='p1-fixture' AND e.command_id=? AND e.event_kind='RestoreStoreReview' AND r.operation='RestoreStoreReview' AND e.version=? AND json_extract(e.payload_json,'$.desiredGeneration')=?",rusqlite::params![r.command(),r.water,r.water],|r|r.get(0))?;
            if v.reminder_generation<r.water||n!=1{return guard("ACTIVATION_WATER");}Ok(())
        });
        if let Err(e)=check{let _=store.close();return Err(e);}Ok(store)
    }
    fn check(&self)->StoreResult<()>{
        if self.blocked||self.history()?.last()!=self.selected.as_ref()||self.active.is_some()!=self.selected.is_some(){return guard("ACTIVATION_REOPEN_REQUIRED");}
        if let Some(r)=&self.selected{self.verify_selected(r)?;}Ok(())
    }
    pub fn current(&self)->StoreResult<Option<AcademicSelection>>{self.check()?;Ok(self.selected.as_ref().map(|r|r.selection.clone()))}
    fn at(&self,epoch:u32)->StoreResult<String>{
        self.check()?;let r=self.selected.as_ref().ok_or(StoreError::Guard("STALE_STORE_EPOCH"))?;
        if r.selection.epoch!=epoch{return guard("STALE_STORE_EPOCH");}Ok(r.digest())
    }
    // Review token binds the raw lifecycle digest to the committed epoch.
    // Same-epoch exact replays use their original raw digest; stale tokens
    // cannot be reinterpreted against a restored copy of old records.
    pub fn view(&mut self,epoch:u32)->StoreResult<View>{
        let scope=self.at(epoch)?;
        let mut v=self.active.as_mut().ok_or(StoreError::Guard("ACTIVATION_REOPEN_REQUIRED"))?.view()?;
        v.review_digest=format!("{scope}:{}",v.review_digest);Ok(v)
    }
    pub fn execute(&mut self,epoch:u32,id:&str,action:Action,review:&str,confirmed:bool,now:i64)->StoreResult<AcademicReceipt>{
        let scope=self.at(epoch)?;
        if !id_ok(id){return guard("INVALID_INPUT");}
        let (binding,raw)=review.split_once(':').ok_or(StoreError::Guard("STALE_REVIEW"))?;
        if binding!=scope||!digest_ok(raw){return guard("STALE_REVIEW");}
        let command=format!("epoch-{}",hash(format!("{scope}|{id}").as_bytes()));
        self.active.as_mut().ok_or(StoreError::Guard("ACTIVATION_REOPEN_REQUIRED"))?.execute(&command,action,raw,confirmed,now)
    }
    fn prepare(&self,r:&mut Record,high:i64,now:i64)->StoreResult<()>{
        {
            let _scope=OwnerScope::enter()?;
            let source=PrivateRoot::open(&self.generation(&r.selection.generation))?;
            let proof=validate_inner(&source,READY)?;
            if proof.manifest_sha256!=r.selection.manifest_sha256{return guard("SELECTION_DIGEST");}
            let dir=PrivateRoot::create_new(&self.active_path(r))?;
            let bytes=required(&source,SNAP,DB_MAX)?;write_new(&dir,DB,&bytes)?;
            if required(&dir,DB,DB_MAX)?!=bytes{return guard("ACTIVATION_COPY");}
            let sp=Payload::open(&source,false)?;let dp=Payload::open(&dir,true)?;sp.copy_into(&dp)?;
            let mut db=connect(&dir)?;durable_settings(&db,true)?;
            {let sealed=snapshot(&source)?;same_data(&db,&sealed)?;}
            dp.verify(&db)?;r.water=academic_lifecycle::fence_restore(&mut db,&r.command(),high,now)?;
            dp.verify(&db)?;dir.verify_database_family()?;
            db.close().map_err(|(_,e)|StoreError::Sql(e))?;dir.verify_database_family()?;
            if validate_inner(&source,READY)?!=proof{return guard("RESTORE_SOURCE_CHANGED");}
            write_new(&dir,BINDING,r.encode().as_bytes())?;
        }
        self.open_active(r)?.close()
    }
    pub fn activate(&mut self,op:&str,expected:Option<&AcademicSelection>,generation:&str,proof:&AcademicBackupReceipt,confirmed:bool,now:i64)->StoreResult<AcademicSelection>{
        self.activate_inner(op,expected,generation,proof,confirmed,now,0)
    }
    fn activate_inner(&mut self,op:&str,expected:Option<&AcademicSelection>,generation:&str,proof:&AcademicBackupReceipt,confirmed:bool,now:i64,point:u8)->StoreResult<AcademicSelection>{
        if !confirmed||!id_ok(op)||!id_ok(generation)||!digest_ok(&proof.manifest_sha256)||proof.payload_files!=4||now<0{return guard("SELECTION_CONFIRMATION");}
        self.check()?;
        let rows=self.history()?;
        if let Some((i,r))=rows.iter().enumerate().find(|(_,r)|r.op==op){
            if expected!=i.checked_sub(1).map(|j|&rows[j].selection)||r.selection.generation!=generation||r.selection.manifest_sha256!=proof.manifest_sha256{return guard("SELECTION_MISMATCH");}
            if i+1!=rows.len(){return guard("STALE_STORE_EPOCH");}return Ok(r.selection.clone());
        }
        if expected!=self.selected.as_ref().map(|r|&r.selection)||expected.is_some_and(|r|r.generation==generation){return guard("STALE_SELECTION");}
        let epoch=rows.len() as u32+1;if epoch>MAX_EPOCH{return guard("SELECTION_LIMIT");}
        if validate_generation(&self.generation(generation))?!=*proof{return guard("SELECTION_DIGEST");}
        let mut high=self.selected.as_ref().map(|r|r.water).unwrap_or(0);let mut preserved=ZERO.to_owned();
        if let Some(old)=self.active.as_mut(){
            let b=create_backup(old,&self.preserved.path,op)?;preserved=b.manifest_sha256;
            let _scope=OwnerScope::enter()?;let p=PrivateRoot::open(&self.preserved.path.join(format!("backup-{op}")))?;
            let db=snapshot(&p)?;high=high.max(academic_lifecycle::view(&db)?.reminder_generation);
        }
        let mut r=Record{selection:AcademicSelection{epoch,generation:generation.to_owned(),manifest_sha256:proof.manifest_sha256.clone()},op:op.to_owned(),prior:rows.last().map(|p|p.digest()).unwrap_or_else(||ZERO.to_owned()),preserved,water:0};
        self.prepare(&mut r,high,now)?;
        // Preserve failed attempts; never overwrite a candidate or intent.
        {let _scope=OwnerScope::enter()?;write_new(&self.journal,&intent_name(op),r.encode().as_bytes())?;}
        #[cfg(test)]
        if point==1{std::process::exit(79);}
        self.blocked=true;
        if let Some(old)=self.active.take(){old.close()?;}
        {
            let _scope=OwnerScope::enter()?;
            if self.history_inner()?!=rows||required(&self.journal,&intent_name(op),2048)?!=r.encode().as_bytes(){return guard("SELECTION_CONFLICT");}
            if unsafe{MoveFileExW(wide(&self.journal.path.join(intent_name(op)))?.as_ptr(),wide(&self.journal.path.join(commit_name(epoch)))?.as_ptr(),8)}==0{return guard("SELECTION_MOVE");}
        }
        #[cfg(test)]
        if point==2{std::process::exit(80);}
        #[cfg(not(test))]
        let _=point;
        if self.history()?.last()!=Some(&r){return guard("SELECTION_CONFLICT");}
        self.active=Some(self.open_active(&r)?);self.selected=Some(r.clone());self.blocked=false;Ok(r.selection)
    }
    pub fn close(mut self)->StoreResult<()>{if let Some(s)=self.active.take(){s.close()?;}Ok(())}
}

// Fixed trusted desktop fixture: initial setup only, no automatic repair or
// reseeding. A successful startup thereafter is a guarded read/reopen.
const DESKTOP_READY:&str="desktop-ready.rec";
const DESKTOP_MARKER:&[u8]=b"AcademIQ FX06 synthetic desktop v1";
#[derive(Clone,Debug)]
pub struct DesktopView{pub epoch:u32,pub view:View}
fn desktop_clock()->StoreResult<i64>{
    let elapsed=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|_|StoreError::Guard("INVALID_CLOCK"))?;
    i64::try_from(elapsed.as_millis()).map_err(|_|StoreError::Guard("INVALID_CLOCK"))
}
fn desktop_root(fixture:&Path,initialize:bool)->StoreResult<PrivateRoot>{
    let p=fixture.join("academic-private");
    let missing=match fs::symlink_metadata(&p){Ok(_)=>false,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>true,Err(_)=>return guard("DESKTOP_FIXTURE_PATH")};
    if !missing{
        let _scope=OwnerScope::enter()?;
        let root=PrivateRoot::open(&p)?;
        if required(&root,DESKTOP_READY,1024)?!=DESKTOP_MARKER{return guard("DESKTOP_FIXTURE_INCOMPLETE");}
        return Ok(root);
    }
    if !initialize{return guard("DESKTOP_FIXTURE_INCOMPLETE");}
    let root={let _scope=OwnerScope::enter()?;PrivateRoot::create_new(&p)?};
    let base=p.join("active");let gens=p.join("generations");let backups=p.join("backups");
    {let _scope=OwnerScope::enter()?;for path in [&base,&gens,&backups]{PrivateRoot::create_new(path)?;}}
    let now=desktop_clock()?;
    let mut s=AcademicStore::create_new(&p.join("source"),now)?;
    s.seed_synthetic_custody(now)?;
    let proof=s.create_backup(&backups,"initial")?;s.close()?;
    if stage_restore(&backups.join("backup-initial"),&gens,"initial")?!=proof{return guard("DESKTOP_FIXTURE_PROOF");}
    let mut c=AcademicController::open(&base,&gens,true)?;
    let chosen=c.activate("initial",None,"initial",&proof,true,now)?;
    let initial=c.view(chosen.epoch)?;
    // The initial synthetic fixture requires a future pending reminder for
    // FX-06. This one trusted setup action is not a restored reminder replay.
    c.execute(chosen.epoch,"fixture-initial-review",Action::ReviewReminder,&initial.review_digest,true,now)?;
    let v=c.view(chosen.epoch)?;
    if v.module_id!="M1"||v.archived||v.completed_history!=1||v.active_work!=1||v.pending_reminders!=1{return guard("DESKTOP_FIXTURE_STATE");}
    c.close()?;
    {let _scope=OwnerScope::enter()?;write_new(&root,DESKTOP_READY,DESKTOP_MARKER)?;}
    Ok(root)
}
pub fn desktop_status(fixture:&Path,initialize:bool)->StoreResult<DesktopView>{
    let root=desktop_root(fixture,initialize)?;
    let mut c=AcademicController::open(&root.path.join("active"),&root.path.join("generations"),false)?;
    let epoch=c.current()?.ok_or(StoreError::Guard("DESKTOP_FIXTURE_INCOMPLETE"))?.epoch;
    let v=c.view(epoch)?;c.close()?;Ok(DesktopView{epoch,view:v})
}
pub fn desktop_action(fixture:&Path,epoch:u32,action:Action,review:&str,confirmed:bool)->StoreResult<DesktopView>{
    if !confirmed||review.len()!=129{return guard("INVALID_INPUT");}
    let root=desktop_root(fixture,false)?;
    let mut c=AcademicController::open(&root.path.join("active"),&root.path.join("generations"),false)?;
    let action_name=match action{Action::Archive=>"archive",Action::Restore=>"restore",Action::ReviewReminder=>"review"};
    // Deterministic request identity: same reviewed action replays; different
    // review or epoch cannot be silently replayed against another state.
    let id=hash(format!("{action_name}|{review}").as_bytes());
    let result=c.execute(epoch,&id,action,review,confirmed,desktop_clock()?);
    let view=match result{Ok(_)=>c.view(epoch),Err(e)=>Err(e)};
    c.close()?;Ok(DesktopView{epoch,view:view?})
}

#[cfg(test)]
mod tests{
    use super::*;
    use std::{process::{Command,Stdio},time::{Instant,Duration}};
    fn path(k:&str)->PathBuf{PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(k)}
    fn roots(k:&str)->(PathBuf,PathBuf){(path(&format!("p1-active-{k}")),path(&format!("p1-gens-{k}")))}
    fn setup(k:&str)->(AcademicController,AcademicBackupReceipt,AcademicBackupReceipt){
        let (base,gens)=roots(k);let backs=path(&format!("p1-act-backs-{k}"));
        for p in [&base,&gens,&backs]{PrivateRoot::create_new(p).unwrap();}
        let mut s=AcademicStore::create_new(&path(&format!("p1-act-src-{k}")),1).unwrap();s.seed_synthetic_custody(2).unwrap();
        let a=s.create_backup(&backs,"one").unwrap();
        let v=s.view().unwrap();s.execute("archive",Action::Archive,&v.review_digest,true,3).unwrap();
        let b=s.create_backup(&backs,"two").unwrap();s.close().unwrap();
        assert_eq!(stage_restore(&backs.join("backup-one"),&gens,"one").unwrap(),a);
        assert_eq!(stage_restore(&backs.join("backup-two"),&gens,"two").unwrap(),b);
        (AcademicController::open(&base,&gens,true).unwrap(),a,b)
    }
    #[test] fn restore_switch_fences_old_epoch_and_reminders(){
        let(mut c,a,b)=setup("switch");
        let one=c.activate("first",None,"two",&b,true,4).unwrap();let v=c.view(1).unwrap();assert!(v.archived);assert_eq!(v.reminder_generation,3);
        c.execute(1,"restore",Action::Restore,&v.review_digest,true,5).unwrap();
        let v=c.view(1).unwrap();c.execute(1,"review",Action::ReviewReminder,&v.review_digest,true,6).unwrap();
        assert_eq!(c.view(1).unwrap().reminder_generation,4);let stale=c.view(1).unwrap();
        let two=c.activate("second",Some(&one),"one",&a,true,7).unwrap();assert_eq!(two.epoch,2);
        let v=c.view(2).unwrap();assert!(!v.archived);assert_eq!((v.completed_history,v.pending_reminders,v.reminder_generation),(1,0,5));
        assert!(c.view(1).is_err());assert!(c.execute(2,"stale",Action::Archive,&stale.review_digest,true,8).is_err());
        c.execute(2,"review",Action::ReviewReminder,&v.review_digest,true,8).unwrap();assert_eq!(c.view(2).unwrap().reminder_generation,6);
        let(base,gens)=roots("switch");c.close().unwrap();let mut c=AcademicController::open(&base,&gens,false).unwrap();
        assert_eq!(c.current().unwrap(),Some(two));assert_eq!(c.view(2).unwrap().pending_reminders,1);
        assert_eq!(validate_generation(&gens.join("generation-one")).unwrap(),a);assert_eq!(validate_generation(&gens.join("generation-two")).unwrap(),b);
        assert!(validate_backup(&base.join("preserved").join("backup-second")).is_ok());c.close().unwrap();
    }
    #[test] fn confirmation_replay_and_lease(){
        let(mut c,a,b)=setup("lease");let(base,gens)=roots("lease");
        assert!(AcademicController::open(&base,&gens,false).is_err());
        assert!(c.activate("one",None,"one",&a,false,4).is_err());
        let one=c.activate("one",None,"one",&a,true,4).unwrap();
        assert_eq!(c.activate("one",None,"one",&a,true,5).unwrap(),one);
        assert!(c.activate("one",None,"two",&b,true,5).is_err());
        let v=c.view(1).unwrap();let receipt=c.execute(1,"review",Action::ReviewReminder,&v.review_digest,true,5).unwrap();
        assert_eq!(c.execute(1,"review",Action::ReviewReminder,&v.review_digest,true,6).unwrap(),receipt);
        assert!(c.activate("two",None,"two",&b,true,5).is_err());
        c.activate("two",Some(&one),"two",&b,true,6).unwrap();
        assert!(c.activate("one",None,"one",&a,true,7).is_err());c.close().unwrap();
    }
    #[test] fn selected_binding_tamper_refused(){
        let(mut c,a,_)=setup("binding");c.activate("one",None,"one",&a,true,4).unwrap();c.close().unwrap();
        let(base,gens)=roots("binding");fs::write(base.join("active-one").join(BINDING),b"bad").unwrap();
        assert!(AcademicController::open(&base,&gens,false).is_err());
    }
    #[test] fn previous_backup_missing_refuses_reopen(){
        let(mut c,a,b)=setup("backup");let one=c.activate("one",None,"one",&a,true,4).unwrap();
        c.activate("two",Some(&one),"two",&b,true,5).unwrap();c.close().unwrap();let(base,gens)=roots("backup");
        fs::remove_file(base.join("preserved").join("backup-two").join(COMPLETE)).unwrap();
        assert!(AcademicController::open(&base,&gens,false).is_err());
    }
    fn abrupt(k:&str,point:u8){
        let(base,gens)=roots(k);
        if std::env::var_os("ACADEMIQ_P1_ACT_CHILD").is_some(){
            let mut c=AcademicController::open(&base,&gens,false).unwrap();let one=c.current().unwrap().unwrap();
            let b=validate_generation(&gens.join("generation-two")).unwrap();
            c.activate_inner("two",Some(&one),"two",&b,true,5,point).unwrap();panic!("interrupt not reached");
        }
        let(mut c,a,b)=setup(k);let one=c.activate("one",None,"one",&a,true,4).unwrap();c.close().unwrap();
        let log=fs::OpenOptions::new().write(true).create_new(true).open(path(&format!("p1-act-child-{k}.log"))).unwrap();let err=log.try_clone().unwrap();
        let name=format!("{}::{}",module_path!().split_once("::").unwrap().1,if point==1{"abrupt_precommit"}else{"abrupt_postcommit"});
        let mut child=Command::new(std::env::current_exe().unwrap()).args(["--exact",name.as_str(),"--nocapture"]).env("ACADEMIQ_P1_ACT_CHILD","1").stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop{match child.try_wait(){Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),_=>{let _=child.kill();let _=child.wait();panic!("activation child deadline");}}};
        assert_eq!(status.code(),Some(if point==1{79}else{80}));
        let mut c=AcademicController::open(&base,&gens,false).unwrap();
        if point==1{assert_eq!(c.current().unwrap(),Some(one.clone()));assert!(base.join("journal").join(intent_name("two")).is_file());
            c.activate("retry",Some(&one),"two",&b,true,6).unwrap();}
        assert_eq!(c.current().unwrap().unwrap().epoch,2);assert!(c.view(2).unwrap().archived);assert_eq!(c.view(2).unwrap().pending_reminders,0);c.close().unwrap();
    }
    #[test] fn desktop_reopen_archive_restore_review(){
        let p=path("p1-desktop-facade");PrivateRoot::create_new(&p).unwrap();
        let v=desktop_status(&p,true).unwrap();assert_eq!((v.epoch,v.view.pending_reminders,v.view.completed_history),(1,1,1));
        assert!(desktop_action(&p,v.epoch,Action::Archive,&v.view.review_digest,false).is_err());
        let a=desktop_action(&p,v.epoch,Action::Archive,&v.view.review_digest,true).unwrap();
        assert!(a.view.archived);assert_eq!((a.view.active_work,a.view.pending_reminders),(0,0));
        assert_eq!(desktop_status(&p,true).unwrap().view,a.view);
        let r=desktop_action(&p,a.epoch,Action::Restore,&a.view.review_digest,true).unwrap();
        assert_eq!((r.view.module_id,r.view.completed_history,r.view.pending_reminders),("M1",1,0));
        let d=desktop_action(&p,r.epoch,Action::ReviewReminder,&r.view.review_digest,true).unwrap();
        assert_eq!(d.view.pending_reminders,1);assert!(d.view.reminder_generation>r.view.reminder_generation);
        assert_eq!(desktop_status(&p,true).unwrap().view,d.view);
        assert_eq!(desktop_action(&p,r.epoch,Action::ReviewReminder,&r.view.review_digest,true).unwrap().view,d.view);
    }
    #[test] fn desktop_partial_setup_is_not_reseeded(){
        let p=path("p1-desktop-partial");PrivateRoot::create_new(&p).unwrap();
        PrivateRoot::create_new(&p.join("academic-private")).unwrap();
        assert!(desktop_status(&p,true).is_err());
        assert!(!p.join("academic-private").join("source").exists());
    }
    #[test] fn abrupt_precommit(){abrupt("pre",1);}
    #[test] fn abrupt_postcommit(){abrupt("post",2);}
}
