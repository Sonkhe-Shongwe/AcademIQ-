//! Synthetic writable restore activation. The sealed generation stays immutable.
//! Cooperative controller with synthetic native worker lifetime/marker boundary.
//! Production worker/restart reconciliation and native reminders remain separate.
//! No power-loss guarantee.
use super::*;
use std::{cell::Cell,rc::Rc};
#[path = "native_worker.rs"]
mod native_worker;
const BINDING:&str="activation.rec";
const WORK_MAX:usize=16;

fn active_path(root:&PrivateRoot,r:&Record)->PathBuf {root.path.join(format!("active-{}",r.op))}
fn check_live_custody(s:&mut PrivateStore)->StoreResult<()> {
    let c=FileCustody::open(s,false)?;
    let _scope=OwnerScope::enter()?;
    c.verify_boundary()?;
    let (mut stages,mut manifests,mut blobs)=(BTreeSet::new(),BTreeSet::new(),BTreeSet::new());
    for k in c.ids()? {
        let r=c.row(&k)?.ok_or(StoreError::Guard("ACTIVATION_CUSTODY"))?;
        let m=c.manifest(&k,&r)?;
        manifests.insert(FileCustody::manifest_name(&k));
        match r.state.as_str() {
            "PREPARED"=>{let n=FileCustody::stage(&k);m.verify(&required(&c.stages,&n,MAX)?)?;stages.insert(n);}
            "RECONCILED"=>{let n=FileCustody::blob(&m);m.verify(&required(&c.blobs,&n,MAX)?)?;blobs.insert(n);}
            _=>return guard("ACTIVATION_CUSTODY"),
        }
    }
    exact(&c.stages,&stages)?;exact(&c.manifests,&manifests)?;exact(&c.blobs,&blobs)?;
    Ok(())
}
fn open_active(root:&PrivateRoot,r:&Record)->StoreResult<PrivateStore> {
    let p=active_path(root,r);
    {
        let _scope=OwnerScope::enter()?;
        let dir=PrivateRoot::open(&p)?;
        if required(&dir,BINDING,2048)?!=r.encode().as_bytes() {return guard("ACTIVATION_BINDING");}
    }
    let mut store=PrivateStore::open_existing(&p)?;
    if let Err(e)=check_live_custody(&mut store) {
        // Preserve the candidate even if it cannot be admitted.
        let _=store.close();return Err(e);
    }
    Ok(store)
}
fn copy_folder(source:&PrivateRoot,dest:&PrivateRoot,max:usize,total:&mut usize)->StoreResult<()> {
    let files=names(source)?;
    for n in &files {
        let b=required(source,n,max)?;
        *total=total.checked_add(b.len()).ok_or(StoreError::Guard("BACKUP_LIMIT"))?;
        if *total>TOTAL {return guard("BACKUP_LIMIT");}
        write_new(dest,n,&b)?;
        if required(dest,n,max)?!=b {return guard("ACTIVATION_COPY");}
    }
    exact(dest,&files)
}
fn prepare_candidate(generations:&PrivateRoot,root:&PrivateRoot,r:&Record)->StoreResult<()> {
    {
        let _scope=OwnerScope::enter()?;
        let source=Tree::open(generations,&r.selection.generation,false)?;
        let proof=source.validate(&r.selection.generation)?;
        if proof.manifest_sha256!=r.selection.manifest_sha256 {return guard("SELECTION_DIGEST");}
        let dir=PrivateRoot::create_new(&active_path(root,r))?;
        let bytes=required(&source.dir,SNAP,DB_MAX)?;
        let mut total=bytes.len();
        write_new(&dir,DB,&bytes)?;
        if required(&dir,DB,DB_MAX)?!=bytes {return guard("ACTIVATION_COPY");}
        for (from,name,max) in [(&source.stages,"stages",MAX),(&source.manifests,"manifests",1024),(&source.blobs,"blobs",MAX)] {
            let to=PrivateRoot::create_new(&dir.path.join(name))?;
            copy_folder(from,&to,max,&mut total)?;
        }
        let db=connect(&dir)?;
        durable_settings(&db,true)?;
        bound_db(&db)?;
        {let sealed=snapshot(&source.dir)?;same_data(&db,&sealed)?;}
        dir.verify_database_family()?;
        db.close().map_err(|(_,e)|StoreError::Sql(e))?;
        dir.verify_database_family()?;
        if source.validate(&r.selection.generation)?!=proof {return guard("RESTORE_SOURCE_CHANGED");}
        write_new(&dir,BINDING,r.encode().as_bytes())?;
    }
    // Exercise the real guarded reopen and inventory check before selecting.
    open_active(root,r)?.close()
}
/// Cooperative work permit, not an OS worker. Its duplicated lease prevents
/// reopening the controller until all registered work has released its permit.
pub struct WorkPermit {count:Rc<Cell<usize>>,_lease:File}
impl Drop for WorkPermit {fn drop(&mut self){self.count.set(self.count.get()-1);}}

pub struct ActiveController<'a> {
    active:Option<PrivateStore>,selected:Option<Selection>,journal:SelectionJournal<'a>,
    root:PrivateRoot,backups:PrivateRoot,work:Rc<Cell<usize>>,
}
impl<'a> ActiveController<'a> {
    pub fn open(generations:&'a PrivateRoot,fresh:bool)->StoreResult<Self> {
        let journal=SelectionJournal::open(generations,fresh)?;
        let (root,backups,rows)={
            let _scope=OwnerScope::enter()?;
            let p=generations.path.join("activation");
            let root=if fresh {PrivateRoot::create_new(&p)?}else{PrivateRoot::open(&p)?};
            let p=root.path.join("preserved");
            let backups=if fresh {PrivateRoot::create_new(&p)?}else{PrivateRoot::open(&p)?};
            let rows=journal.history()?;
            (root,backups,rows)
        };
        native_worker::reconcile_reaped(&root,&journal)?;
        native_worker::ensure_idle(&root)?;
        let selected=journal.current()?;
        let active=match rows.last(){Some(r)=>Some(open_active(&root,r)?),None=>None};
        Ok(Self{active,selected,journal,root,backups,work:Rc::new(Cell::new(0))})
    }
    fn check_current(&self)->StoreResult<()> {
        if self.work.get()==0 {native_worker::ensure_idle(&self.root)?;}
        if self.journal.current()?!=self.selected||self.active.is_some()!=self.selected.is_some() {
            return guard("ACTIVATION_REOPEN_REQUIRED");
        }
        Ok(())
    }
    pub fn current(&self)->StoreResult<Option<Selection>> {self.check_current()?;Ok(self.selected.clone())}
    fn epoch(&self,epoch:u32)->StoreResult<()> {
        self.check_current()?;
        if self.selected.as_ref().map(|r|r.epoch)!=Some(epoch) {return guard("STALE_STORE_EPOCH");}
        Ok(())
    }
    pub fn begin_work(&self,epoch:u32)->StoreResult<WorkPermit> {
        self.epoch(epoch)?;
        if self.work.get()>=WORK_MAX {return guard("WORK_LIMIT");}
        let lease=io(self.journal._lease.try_clone())?;
        self.work.set(self.work.get()+1);
        Ok(WorkPermit{count:self.work.clone(),_lease:lease})
    }
    pub fn rename(&mut self,epoch:u32,id:&str,expected:i64,name:&str,now:i64)->StoreResult<Receipt> {
        self.epoch(epoch)?;
        self.active.as_mut().ok_or(StoreError::Guard("ACTIVATION_REOPEN_REQUIRED"))?.rename(id,expected,name,now)
    }
    pub fn workspace(&self,epoch:u32)->StoreResult<(String,i64)> {
        self.epoch(epoch)?;
        let s=self.active.as_ref().ok_or(StoreError::Guard("ACTIVATION_REOPEN_REQUIRED"))?;
        s.root.verify_database_family()?;
        if s.blocked {return guard("CUSTODY_RECONCILE_REQUIRED");}
        Ok(s.db.query_row("SELECT name,version FROM workspace WHERE id='p0-fixture'",[],|r|Ok((r.get(0)?,r.get(1)?)))?)
    }
    pub fn activate(&mut self,op:&str,expected:Option<&Selection>,target:&RestoreReceipt,confirmed:bool)->StoreResult<Selection> {
        self.activate_inner(op,expected,target,confirmed,0)
    }
    fn activate_inner(&mut self,op:&str,expected:Option<&Selection>,target:&RestoreReceipt,confirmed:bool,point:u8)->StoreResult<Selection> {
        if !confirmed||!id_ok(op)||!id_ok(&target.generation)||!digest_ok(&target.manifest_sha256) {return guard("SELECTION_CONFIRMATION");}
        self.check_current()?;
        if self.work.get()!=0 {return guard("ACTIVATION_BUSY");}
        native_worker::ensure_idle(&self.root)?;
        let rows={let _scope=OwnerScope::enter()?;self.journal.history()?};
        if rows.iter().any(|r|r.op==op) {
            // Journal validates exact replay, including prior and target.
            return self.journal.select(op,expected,target,confirmed);
        }
        if self.selected.as_ref()!=expected||expected.is_some_and(|s|s.generation==target.generation) {return guard("STALE_SELECTION");}
        let epoch=rows.len() as u32+1;
        if epoch>MAX_EPOCH {return guard("SELECTION_LIMIT");}
        let selection=Selection{epoch,generation:target.generation.clone(),manifest_sha256:target.manifest_sha256.clone()};
        let rec=Record{op:op.to_owned(),prior:rows.last().map(|r|r.digest()).unwrap_or_else(||ZERO.to_owned()),selection};
        {
            let _scope=OwnerScope::enter()?;
            self.journal.verify(&rec.selection)?;
        }
        // No existing candidate or preserved backup is overwritten. A failed
        // pre-commit attempt remains evidence; retry with a fresh operation ID.
        prepare_candidate(self.journal.root,&self.root,&rec)?;
        if let Some(old)=self.active.as_mut() {
            let mut custody=FileCustody::open(old,false)?;
            create_backup(&mut custody,&self.backups,op)?;
        }
        // Synchronous &mut controller plus zero work permits: no outstanding
        // admitted operation. The old store remains on disk, never renamed.
        if let Some(old)=self.active.take(){old.close()?;}
        // Once the old handle is gone, block this controller on any error;
        // reopening consults the committed journal and never guesses/falls back.
        let chosen=self.journal.select_inner(op,expected,target,confirmed,point)?;
        if chosen!=rec.selection {return guard("ACTIVATION_BINDING");}
        self.selected=Some(chosen.clone());
        self.active=Some(open_active(&self.root,&rec)?);
        Ok(chosen)
    }
    pub fn close(mut self)->StoreResult<()> {
        if self.work.get()!=0 {return guard("ACTIVATION_BUSY");}
        native_worker::ensure_idle(&self.root)?;
        if let Some(s)=self.active.take(){s.close()?;}
        Ok(())
    }
}

// Narrow trusted desktop synthetic facade. Host supplies the fixed, generated
// fixture path; renderer never supplies paths, SQL, epoch, process or arguments.
pub fn desktop_worker_entry()->Option<i32>{
    let mut args=std::env::args_os();
    args.next();
    match (args.next(),args.next()){
        (None,None)=>None,
        (Some(a),None) if a==std::ffi::OsStr::new("--academiq-p0-worker")=>Some(native_worker::desktop_payload(false)),
        (Some(a),None) if a==std::ffi::OsStr::new("--academiq-p0-worker-leaf")=>Some(native_worker::desktop_payload(true)),
        _=>Some(64),
    }
}
pub fn desktop_elevated()->StoreResult<bool>{
    let mut raw:Ptr=null_mut();
    if unsafe{OpenProcessToken(GetCurrentProcess(),8,&mut raw)}==0||raw.is_null(){
        return guard("DESKTOP_TOKEN_QUERY");
    }
    let token=unsafe{OwnedHandle::from_raw_handle(raw)};
    let (mut value,mut returned)=(0u32,0u32);
    if unsafe{GetTokenInformation(token.as_raw_handle(),20,(&mut value as *mut u32).cast(),4,&mut returned)}==0||returned!=4||value>1{
        return guard("DESKTOP_TOKEN_QUERY");
    }
    Ok(value==1)
}
fn desktop_root(fixture:&Path)->StoreResult<PrivateRoot>{
    let path=fixture.join("private");
    let fresh=!io(path.try_exists())?;
    if !fresh{return PrivateRoot::open(&path);}
    // Exclusive creation, never repair/overwrite a partially initialized root.
    let outer={let _scope=OwnerScope::enter()?;PrivateRoot::create_new(&path)?};
    let mut source=PrivateStore::create_new(&outer.path.join("source"),0)?;
    let (backups,gens)={
        let _scope=OwnerScope::enter()?;
        (PrivateRoot::create_new(&outer.path.join("backups"))?,PrivateRoot::create_new(&outer.path.join("generations"))?)
    };
    source.rename("first",1,"First snapshot",1)?;
    {
        let mut custody=FileCustody::open(&mut source,true)?;
        let bytes=b"AcademIQ synthetic desktop blob";
        custody.prepare("desktop-blob",bytes,&hash(bytes))?;
        if custody.reconcile("desktop-blob")?.state!="RECONCILED"{return guard("DESKTOP_CUSTODY");}
        create_backup(&mut custody,&backups,"one")?;
    }
    source.rename("second",2,"Second snapshot",2)?;
    create_backup(&mut FileCustody::open(&mut source,false)?,&backups,"two")?;
    source.close()?;
    let one=stage_restore(&backups.path.join("backup-one"),&gens,"one")?;
    stage_restore(&backups.path.join("backup-two"),&gens,"two")?;
    let mut c=ActiveController::open(&gens,true)?;
    if c.activate("one",None,&one,true)?.epoch!=1{return guard("DESKTOP_SELECTION");}
    c.close()?;
    Ok(outer)
}
pub fn desktop_fixture_status(fixture:&Path)->StoreResult<u32>{
    let outer=desktop_root(fixture)?;
    let gens=PrivateRoot::open(&outer.path.join("generations"))?;
    let c=ActiveController::open(&gens,false)?;
    let selected=c.current()?.ok_or(StoreError::Guard("DESKTOP_SELECTION"))?;
    let row=c.workspace(selected.epoch)?;
    if !matches!((selected.epoch,row.0.as_str(),row.1),(1,"First snapshot",2)|(2,"Desktop verified",4)){
        return guard("DESKTOP_FIXTURE_STATE");
    }
    c.close()?;
    Ok(selected.epoch)
}
pub fn desktop_fixture_run(fixture:&Path)->StoreResult<u32>{
    let outer=PrivateRoot::open(&fixture.join("private"))?;
    let gens=PrivateRoot::open(&outer.path.join("generations"))?;
    let a=validate_generation(&gens,"one")?;
    let b=validate_generation(&gens,"two")?;
    let mut c=ActiveController::open(&gens,false)?;
    let selected=c.current()?.ok_or(StoreError::Guard("DESKTOP_SELECTION"))?;
    let epoch=selected.epoch;
    if epoch==1{
        if c.workspace(1)?!=("First snapshot".to_owned(),2){return guard("DESKTOP_FIXTURE_STATE");}
        let edit=c.rename(1,"desktop-old",2,"Desktop preserved",3)?;
        if edit.version!=3||edit!=c.rename(1,"desktop-old",2,"Desktop preserved",4)?{
            return guard("DESKTOP_REPLAY");
        }
    }else if epoch!=2||c.workspace(2)?!=("Desktop verified".to_owned(),4){
        return guard("DESKTOP_FIXTURE_STATE");
    }
    {
        let mut worker=native_worker::launch_desktop(&c,epoch)?;
        native_worker::observe_desktop(&worker)?;
        // The second launch verifies the same permit barrier, with a different
        // candidate; never actually switch back on the replay journey.
        let target=if epoch==1{&b}else{&a};
        if !matches!(c.activate("desktop-blocked",Some(&selected),target,true),Err(StoreError::Guard("ACTIVATION_BUSY"))){
            return guard("DESKTOP_ACTIVATION_BARRIER");
        }
        native_worker::verify_desktop_cancel(&mut worker)?;
    }
    if epoch==1 {
        if c.activate("two",Some(&selected),&b,true)?.epoch!=2{return guard("DESKTOP_SELECTION");}
        if c.workspace(2)?!=("Second snapshot".to_owned(),3){return guard("DESKTOP_FIXTURE_STATE");}
    }
    let edit=c.rename(2,"desktop-current",3,"Desktop verified",5)?;
    if edit.version!=4||edit!=c.rename(2,"desktop-current",3,"Desktop verified",6)?||
        !matches!(c.rename(2,"desktop-current",3,"Changed",7),Err(StoreError::Guard("IDEMPOTENCY_MISMATCH")))||
        !matches!(c.rename(2,"desktop-stale",3,"Stale",7),Err(StoreError::Guard("STALE_VERSION")))||
        !matches!(c.rename(1,"desktop-epoch",4,"Wrong epoch",7),Err(StoreError::Guard("STALE_STORE_EPOCH"))){
        return guard("DESKTOP_REPLAY");
    }
    if c.workspace(2)?!=("Desktop verified".to_owned(),4)||validate_generation(&gens,"one")?!=a||validate_generation(&gens,"two")?!=b{
        return guard("DESKTOP_FIXTURE_STATE");
    }
    let preserved=c.backups.path.join("backup-two");
    validate_backup(&preserved)?;
    let old_path=c.root.path.join("active-one");
    c.close()?;
    let old=PrivateStore::open_existing(&old_path)?;
    if old.db.query_row("SELECT name,version FROM workspace WHERE id='p0-fixture'",[],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?)))?!=("Desktop preserved".to_owned(),3){
        return guard("DESKTOP_PRESERVED");
    }
    {let backup=PrivateRoot::open(&preserved)?;let snap=snapshot(&backup)?;same_data(&old.db,&snap)?;}
    old.close()?;
    let c=ActiveController::open(&gens,false)?;
    if c.workspace(2)?!=("Desktop verified".to_owned(),4){return guard("DESKTOP_REOPEN");}
    c.close()?;
    println!("DESKTOP_PRIVATE_JOURNEY_PASS start_epoch={epoch} end_epoch=2 version=4");
    Ok(epoch)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Command,Stdio};
    use std::time::Instant;
    fn path(name:&str)->PathBuf {PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(name)}
    pub(super) fn setup(name:&str)->(PrivateRoot,RestoreReceipt,RestoreReceipt) {
        let mut s=PrivateStore::create_new(&path(&format!("activation-live-{name}")),0).unwrap();
        let b=PrivateRoot::create_new(&path(&format!("activation-backups-{name}"))).unwrap();
        let r=PrivateRoot::create_new(&path(&format!("activation-root-{name}"))).unwrap();
        s.rename("first",1,"First snapshot",1).unwrap();
        {
            let mut c=FileCustody::open(&mut s,true).unwrap();
            c.prepare("pending",b"stage",&hash(b"stage")).unwrap();
            c.prepare("done",b"blob",&hash(b"blob")).unwrap();c.reconcile("done").unwrap();
            create_backup(&mut c,&b,"one").unwrap();
        }
        s.rename("second",2,"Second snapshot",2).unwrap();
        create_backup(&mut FileCustody::open(&mut s,false).unwrap(),&b,"two").unwrap();
        s.close().unwrap();
        let a=stage_restore(&b.path.join("backup-one"),&r,"one").unwrap();
        let z=stage_restore(&b.path.join("backup-two"),&r,"two").unwrap();
        (r,a,z)
    }
    pub(super) fn first<'a>(r:&'a PrivateRoot,a:&RestoreReceipt)->(ActiveController<'a>,Selection) {
        let mut c=ActiveController::open(r,true).unwrap();
        let one=c.activate("one",None,a,true).unwrap();(c,one)
    }
    #[test] fn switches_writable_store_and_preserves_old() {
        let (r,a,b)=setup("switch");let (mut c,one)=first(&r,&a);
        assert_eq!(c.workspace(1).unwrap(),("First snapshot".to_owned(),2));
        c.rename(1,"edit",2,"Old live edit",3).unwrap();
        let two=c.activate("two",Some(&one),&b,true).unwrap();assert_eq!(two.epoch,2);
        assert_eq!(c.workspace(2).unwrap(),("Second snapshot".to_owned(),3));
        c.rename(2,"newedit",3,"New live edit",4).unwrap();
        let old_path=c.root.path.join("active-one");
        let backup=c.backups.path.join("backup-two");
        c.close().unwrap();
        let old=PrivateStore::open_existing(&old_path).unwrap();
        assert_eq!(old.db.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Old live edit");
        let sealed=PrivateRoot::open(&backup).unwrap();
        assert!(validate_backup(&backup).is_ok());
        let snap=snapshot(&sealed).unwrap();same_data(&old.db,&snap).unwrap();drop(snap);old.close().unwrap();
        assert_eq!(validate_generation(&r,"one").unwrap(),a);assert_eq!(validate_generation(&r,"two").unwrap(),b);
        let c=ActiveController::open(&r,false).unwrap();assert_eq!(c.current().unwrap(),Some(two));
        assert_eq!(c.workspace(2).unwrap(),("New live edit".to_owned(),4));c.close().unwrap();
        println!("PRIVATE_ACTIVATION_SWITCH_VERIFIED");
    }
    #[test] fn stale_epoch_blocks_old_requests() {
        let (r,a,b)=setup("stale");let (mut c,one)=first(&r,&a);
        c.activate("two",Some(&one),&b,true).unwrap();
        assert!(matches!(c.rename(1,"old",3,"Wrong",4),Err(StoreError::Guard("STALE_STORE_EPOCH"))));
        assert!(matches!(c.begin_work(1),Err(StoreError::Guard("STALE_STORE_EPOCH"))));
        assert_eq!(c.workspace(2).unwrap().0,"Second snapshot");c.close().unwrap();
        println!("PRIVATE_ACTIVATION_EPOCH_REJECTED");
    }
    #[test] fn work_permit_blocks_switch() {
        let (r,a,b)=setup("busy");let (mut c,one)=first(&r,&a);
        let permit=c.begin_work(1).unwrap();
        assert!(matches!(c.activate("two",Some(&one),&b,true),Err(StoreError::Guard("ACTIVATION_BUSY"))));
        assert!(!c.root.path.join("active-two").exists());assert_eq!(c.current().unwrap(),Some(one.clone()));
        drop(permit);assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
        c.close().unwrap();println!("PRIVATE_ACTIVATION_QUIESCENCE_VERIFIED");
    }
    #[test] fn permit_retains_cooperative_lease() {
        let (r,a,_)=setup("lease");let (c,_)=first(&r,&a);let permit=c.begin_work(1).unwrap();
        assert!(matches!(c.close(),Err(StoreError::Guard("ACTIVATION_BUSY"))));
        assert!(ActiveController::open(&r,false).is_err());drop(permit);
        ActiveController::open(&r,false).unwrap().close().unwrap();
    }
    #[test] fn confirmation_and_digest_before_copy() {
        let (r,a,_)=setup("confirm");let mut c=ActiveController::open(&r,true).unwrap();
        assert!(c.activate("one",None,&a,false).is_err());
        let mut bad=a.clone();bad.manifest_sha256=ZERO.to_owned();
        assert!(c.activate("one",None,&bad,true).is_err());
        assert!(!c.root.path.join("active-one").exists());assert_eq!(c.current().unwrap(),None);c.close().unwrap();
    }
    #[test] fn replay_preserves_live_edits() {
        let (r,a,b)=setup("replay");let (mut c,one)=first(&r,&a);
        c.rename(1,"edit",2,"Still live",3).unwrap();
        assert_eq!(c.activate("one",None,&a,true).unwrap(),one);
        assert!(c.activate("one",None,&b,true).is_err());
        assert_eq!(c.workspace(1).unwrap(),("Still live".to_owned(),3));c.close().unwrap();
    }
    #[test] fn missing_binding_fails_closed_without_fallback() {
        let (r,a,b)=setup("missing");let (mut c,one)=first(&r,&a);
        c.activate("two",Some(&one),&b,true).unwrap();
        let p=c.root.path.join("active-two").join(BINDING);c.close().unwrap();fs::remove_file(p).unwrap();
        assert!(ActiveController::open(&r,false).is_err());
        assert!(r.path.join("activation").join("active-one").join(DB).is_file());
    }
    #[test] fn old_custody_failure_blocks_activation() {
        let (r,a,b)=setup("custody");let (mut c,one)=first(&r,&a);
        let p=c.active.as_ref().unwrap().root.path.join("stages").join(FileCustody::stage("pending"));
        fs::write(&p,b"damaged").unwrap();
        assert!(c.activate("two",Some(&one),&b,true).is_err());
        assert_eq!(c.current().unwrap(),Some(one));assert_eq!(fs::read(p).unwrap(),b"damaged");c.close().unwrap();
    }
    fn abrupt(point:u8,name:&str) {
        let suffix=if point==1 {"before"}else{"after"};
        if std::env::var_os("ACADEMIQ_ACTIVATION_CHILD").is_some() {
            let r=PrivateRoot::open(&path(&format!("activation-root-{suffix}"))).unwrap();
            let b=validate_generation(&r,"two").unwrap();let mut c=ActiveController::open(&r,false).unwrap();
            let old=c.current().unwrap().unwrap();c.activate_inner("two",Some(&old),&b,true,point).unwrap();
            panic!("activation interruption not reached");
        }
        let (r,a,b)=setup(suffix);
        let one={let (mut c,one)=first(&r,&a);c.rename(1,"edit",2,"Preserved live",3).unwrap();c.close().unwrap();one};
        let log=fs::OpenOptions::new().write(true).create_new(true).open(path(&format!("activation-child-{suffix}.log"))).unwrap();let err=log.try_clone().unwrap();
        let mut child=Command::new(std::env::current_exe().unwrap()).args(["--exact",name,"--nocapture"])
            .env("ACADEMIQ_ACTIVATION_CHILD","1").stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop {match child.try_wait(){
            Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();panic!("activation child deadline");}
        }};
        let code=if point==1 {79}else{80};assert_eq!(status.code(),Some(code));
        let mut c=ActiveController::open(&r,false).unwrap();
        assert!(validate_backup(&c.backups.path.join("backup-two")).is_ok());
        if point==1 {
            assert_eq!(c.current().unwrap(),Some(one.clone()));assert_eq!(c.workspace(1).unwrap().0,"Preserved live");
            assert!(c.activate("two",Some(&one),&b,true).is_err());
            assert_eq!(c.activate("retry",Some(&one),&b,true).unwrap().epoch,2);
        }else{
            assert_eq!(c.current().unwrap().unwrap().epoch,2);
            assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
        }
        assert_eq!(c.workspace(2).unwrap().0,"Second snapshot");assert_eq!(validate_generation(&r,"one").unwrap(),a);
        assert!(c.root.path.join("active-one").join(DB).is_file());c.close().unwrap();
        println!("PRIVATE_ACTIVATION_ABRUPT_VERIFIED point={point} child_code={code}");
    }
    #[test] fn abrupt_before_switch() {abrupt(1,"private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::restore_activation::tests::abrupt_before_switch");}
    #[test] fn abrupt_after_switch() {abrupt(2,"private_path::private_store::file_custody::private_backup::restore_staging::restore_selection::restore_activation::tests::abrupt_after_switch");}
}
