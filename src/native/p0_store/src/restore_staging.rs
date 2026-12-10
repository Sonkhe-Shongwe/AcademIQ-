//! Isolated synthetic restore staging. No selection, live activation or mutation.
use super::*;
const READY:&str="ready.json";

#[derive(Debug,Clone,PartialEq,Eq)]
pub struct RestoreReceipt {pub generation:String,pub manifest_sha256:String}
struct Tree {dir:PrivateRoot,stages:PrivateRoot,manifests:PrivateRoot,blobs:PrivateRoot}
impl Tree {
    fn open(root:&PrivateRoot,k:&str,fresh:bool)->StoreResult<Self> {
        if !id_ok(k) {return guard("RESTORE_ID");}
        let p=root.path.join(format!("generation-{k}"));
        let dir=if fresh {PrivateRoot::create_new(&p)?}else{PrivateRoot::open(&p)?};
        let open=|name:&str|{
            let p=dir.path.join(name);
            if fresh {PrivateRoot::create_new(&p)}else{PrivateRoot::open(&p)}
        };
        let (stages,manifests,blobs)=(open("stages")?,open("manifests")?,open("blobs")?);
        Ok(Self{dir,stages,manifests,blobs})
    }
    fn source(&self)->Source<'_> {Source{stages:&self.stages,manifests:&self.manifests,blobs:&self.blobs}}
    fn exact(&self,ready:bool)->StoreResult<()> {
        let mut n:BTreeSet<String>=["snapshot.sqlite","manifest.json","stages","manifests","blobs"].into_iter().map(str::to_owned).collect();
        if ready {n.insert(READY.to_owned());}
        exact(&self.dir,&n)
    }
    fn validate(&self,k:&str)->StoreResult<RestoreReceipt> {
        self.exact(true)?;
        let meta=required(&self.dir,META,MANIFEST_MAX)?;
        let digest=hash(&meta);
        if required(&self.dir,READY,1024)?!=marker(&digest).as_bytes() {return guard("RESTORE_MARKER");}
        let (actual,_)=inventory_mode(&self.dir,Some(&self.source()),false)?;
        if actual.as_bytes()!=meta {return guard("RESTORE_MANIFEST");}
        self.exact(true)?;
        Ok(RestoreReceipt{generation:k.to_owned(),manifest_sha256:digest})
    }
}
pub fn validate_generation(root:&PrivateRoot,k:&str)->StoreResult<RestoreReceipt> {
    let _scope=OwnerScope::enter()?;
    dir_check(root)?;
    Tree::open(root,k,false)?.validate(k)
}
pub fn stage_restore(bundle:&Path,root:&PrivateRoot,k:&str)->StoreResult<RestoreReceipt> {
    stage_inner(bundle,root,k,false)
}
fn stage_inner(bundle:&Path,root:&PrivateRoot,k:&str,interrupt:bool)->StoreResult<RestoreReceipt> {
    let _scope=OwnerScope::enter()?;
    if !id_ok(k) {return guard("RESTORE_ID");}
    let source=PrivateRoot::open(bundle)?;
    dir_check(root)?;disjoint(&source,root)?;
    let proof=validate_inner(&source)?;
    let meta=required(&source,META,MANIFEST_MAX)?;
    let db=required(&source,SNAP,DB_MAX)?;
    let (actual,entries)=inventory(&source,None)?;
    if actual.as_bytes()!=meta||hash(&meta)!=proof.manifest_sha256 {return guard("RESTORE_MANIFEST");}
    let tree=Tree::open(root,k,true)?;
    write_new(&tree.dir,SNAP,&db)?;
    for (name,(digest,len)) in entries {
        let (dir,target,max)=if let Some(id)=name.strip_prefix("m-").and_then(|n|n.strip_suffix(".json")) {
            if !id_ok(id) {return guard("RESTORE_FILENAME");}
            (&tree.manifests,FileCustody::manifest_name(id),1024)
        }else if let Some(id)=name.strip_prefix("s-").and_then(|n|n.strip_suffix(".stage")) {
            if !id_ok(id) {return guard("RESTORE_FILENAME");}
            (&tree.stages,FileCustody::stage(id),MAX)
        }else if let Some(d)=name.strip_prefix("b-").and_then(|n|n.strip_suffix(".blob")) {
            if !digest_ok(d) {return guard("RESTORE_FILENAME");}
            (&tree.blobs,format!("{d}.blob"),MAX)
        }else{return guard("RESTORE_FILENAME");};
        let bytes=required(&source,&name,max)?;
        if bytes.len()!=len||hash(&bytes)!=digest {return guard("RESTORE_FILE_INTEGRITY");}
        write_new(dir,&target,&bytes)?;
    }
    write_new(&tree.dir,META,&meta)?;
    let (rebuilt,_)=inventory_mode(&tree.dir,Some(&tree.source()),false)?;
    if rebuilt.as_bytes()!=meta {return guard("RESTORE_MANIFEST");}
    tree.exact(false)?;
    if validate_inner(&source)?!=proof {return guard("RESTORE_SOURCE_CHANGED");}
    #[cfg(test)]
    if interrupt {std::process::exit(78);}
    write_new(&tree.dir,READY,marker(&proof.manifest_sha256).as_bytes())?;
    tree.validate(k)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Command,Stdio};
    use std::time::Instant;
    fn path(name:&str)->PathBuf {PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(name)}
    fn setup(name:&str)->(PrivateStore,PrivateRoot,PrivateRoot,PathBuf,BackupReceipt) {
        let mut s=PrivateStore::create_new(&path(&format!("restore-live-{name}")),0).unwrap();
        s.rename("rename",1,"Restore fixture",1).unwrap();
        let backups=PrivateRoot::create_new(&path(&format!("restore-backups-{name}"))).unwrap();
        let root=PrivateRoot::create_new(&path(&format!("restore-root-{name}"))).unwrap();
        let receipt={
            let mut c=FileCustody::open(&mut s,true).unwrap();
            for (k,b,ready) in [("one",b"shared".as_slice(),true),("two",b"shared".as_slice(),true),("pending",b"stage".as_slice(),false)] {
                c.prepare(k,b,&hash(b)).unwrap();if ready {c.reconcile(k).unwrap();}
            }
            create_backup(&mut c,&backups,"one").unwrap()
        };
        let p=backups.path.join("backup-one");(s,backups,root,p,receipt)
    }
    fn staged(name:&str)->(PrivateStore,PrivateRoot,PrivateRoot,PathBuf,RestoreReceipt) {
        let (s,b,r,p,_)=setup(name);
        let proof=stage_restore(&p,&r,"one").unwrap();(s,b,r,p,proof)
    }
    #[test] fn restores_exact_snapshot_and_custody() {
        let (mut s,_b,r,p,bp)=setup("exact");
        let proof=stage_restore(&p,&r,"one").unwrap();
        assert_eq!(proof.manifest_sha256,bp.manifest_sha256);
        assert_eq!(validate_generation(&r,"one").unwrap(),proof);
        let tree=Tree::open(&r,"one",false).unwrap();let db=snapshot(&tree.dir).unwrap();
        same_data(&s.db,&db).unwrap();
        assert_eq!(required(&tree.stages,&FileCustody::stage("pending"),MAX).unwrap(),b"stage");
        assert_eq!(names(&tree.blobs).unwrap().len(),1);
        assert_eq!(names(&tree.manifests).unwrap().len(),3);
        drop(db);
        s.rename("later",2,"New live value",2).unwrap();
        assert_eq!(snapshot(&tree.dir).unwrap().query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Restore fixture");
        assert_eq!(validate_backup(&p).unwrap(),bp);assert_eq!(validate_generation(&r,"one").unwrap(),proof);
        s.close().unwrap();println!("PRIVATE_RESTORE_GENERATION_VERIFIED");
    }
    #[test] fn refuses_existing_generation() {
        let (s,_b,r,p,proof)=staged("existing");
        assert!(stage_restore(&p,&r,"one").is_err());
        assert_eq!(validate_generation(&r,"one").unwrap(),proof);s.close().unwrap();
    }
    #[test] fn rejects_invalid_id_and_overlap() {
        let (s,_b,r,p,_)=setup("scope");
        for k in ["../bad","UPPER","a:stream",""] {assert!(stage_restore(&p,&r,k).is_err());}
        let source=PrivateRoot::open(&p).unwrap();
        assert!(stage_restore(&p,&source,"one").is_err());assert!(names(&r).unwrap().is_empty());s.close().unwrap();
    }
    #[test] fn rejects_incomplete_backup_before_staging() {
        let (s,_b,r,p,_)=setup("incomplete");
        fs::remove_file(p.join(DONE)).unwrap();
        assert!(stage_restore(&p,&r,"one").is_err());assert!(names(&r).unwrap().is_empty());s.close().unwrap();
        println!("PRIVATE_RESTORE_INCOMPLETE_REJECTED");
    }
    #[test] fn rejects_corrupt_backup_before_staging() {
        let (s,_b,r,p,_)=setup("corrupt");
        fs::write(p.join("s-pending.stage"),b"bad").unwrap();
        assert!(stage_restore(&p,&r,"one").is_err());assert!(names(&r).unwrap().is_empty());s.close().unwrap();
    }
    #[test] fn rejects_generation_payload_tampering() {
        let (s,_b,r,p,_)=staged("tamper");
        let tree=Tree::open(&r,"one",false).unwrap();
        fs::write(tree.stages.path.join(FileCustody::stage("pending")),b"bad").unwrap();
        assert!(validate_generation(&r,"one").is_err());assert!(validate_backup(&p).is_ok());s.close().unwrap();
    }
    #[test] fn rejects_generation_extra_file() {
        let (s,_b,r,_p,_)=staged("extra");let tree=Tree::open(&r,"one",false).unwrap();
        write_new(&tree.blobs,"extra",b"x").unwrap();assert!(validate_generation(&r,"one").is_err());s.close().unwrap();
    }
    #[test] fn rejects_generation_marker_tampering() {
        let (s,_b,r,_p,_)=staged("marker");
        fs::write(r.path.join("generation-one").join(READY),b"{}").unwrap();
        assert!(matches!(validate_generation(&r,"one"),Err(StoreError::Guard("RESTORE_MARKER"))));s.close().unwrap();
    }
    #[test] fn rejects_generation_hardlink() {
        let (s,_b,r,_p,_)=staged("link");let tree=Tree::open(&r,"one",false).unwrap();
        fs::hard_link(tree.dir.path.join(SNAP),r.path.join("alias")).unwrap();
        assert!(validate_generation(&r,"one").is_err());s.close().unwrap();
    }
    #[test] fn abrupt_before_ready() {
        if std::env::var_os("ACADEMIQ_RESTORE_CHILD").is_some() {
            let root=PrivateRoot::open(&path("restore-root-abrupt")).unwrap();
            stage_inner(&path("restore-backups-abrupt").join("backup-one"),&root,"one",true).unwrap();
            panic!("restore interrupt not reached");
        }
        let (s,_b,r,p,bp)=setup("abrupt");s.close().unwrap();drop(r);
        let log=fs::OpenOptions::new().write(true).create_new(true).open(path("restore-child.log")).unwrap();let err=log.try_clone().unwrap();
        let mut child=Command::new(std::env::current_exe().unwrap())
            .args(["--exact","private_path::private_store::file_custody::private_backup::restore_staging::tests::abrupt_before_ready","--nocapture"])
            .env("ACADEMIQ_RESTORE_CHILD","1").stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err)).spawn().unwrap();
        let start=Instant::now();let status=loop {match child.try_wait(){
            Ok(Some(s))=>break s,Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
            _=>{let _=child.kill();let _=child.wait();panic!("restore child deadline");}
        }};
        assert_eq!(status.code(),Some(78));
        let r=PrivateRoot::open(&path("restore-root-abrupt")).unwrap();let incomplete=r.path.join("generation-one");
        assert!(incomplete.join(META).is_file());assert!(!incomplete.join(READY).exists());
        assert!(validate_generation(&r,"one").is_err());assert!(stage_restore(&p,&r,"one").is_err());
        let proof=stage_restore(&p,&r,"two").unwrap();assert_eq!(validate_generation(&r,"two").unwrap(),proof);
        assert_eq!(validate_backup(&p).unwrap(),bp);assert!(!incomplete.join(READY).exists());
        let s=PrivateStore::open_existing(&path("restore-live-abrupt")).unwrap();
        assert_eq!(s.db.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Restore fixture");
        s.close().unwrap();println!("PRIVATE_RESTORE_ABRUPT_VERIFIED child_code=78");
    }
}

// Sealed selection journal only; live activation is separate.
#[path = "restore_selection.rs"]
pub mod restore_selection;
