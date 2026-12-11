//! Staged child of native private_store, reusing its actual Windows guards.
//! This is the synthetic FX-06 store, not a replacement for PrivateStore v2.
use super::*;
use crate::{academic_schema,academic_lifecycle};
pub use crate::academic_lifecycle::{Action,View,AcademicReceipt};
#[path = "academic_custody.rs"]
mod academic_custody;
use academic_custody::academic_backup;
pub use academic_backup::AcademicBackupReceipt;
pub use academic_backup::academic_activation::{AcademicController,AcademicSelection,DesktopView,desktop_status,desktop_action};

pub struct AcademicStore {
    db: Connection,
    root: PrivateRoot,
    blocked: bool,
}
impl AcademicStore {
    pub fn create_new(path:&Path,now:i64)->StoreResult<Self>{
        if !(0..4070908800000).contains(&now){return guard("INVALID_CLOCK");}
        let _scope=OwnerScope::enter()?;
        let root=PrivateRoot::create_new(path)?;
        reserve_database(&root)?;
        let mut db=connect(&root)?;
        durable_settings(&db,true)?;
        root.verify_database_family()?;
        academic_schema::prepare_academic(&mut db,now)?;
        academic_lifecycle::initialize(&mut db,now)?;
        academic_schema::verify_academic(&db)?;
        root.verify_database_family()?;
        Ok(Self{db,root,blocked:false})
    }
    pub fn open_existing(path:&Path)->StoreResult<Self>{
        let _scope=OwnerScope::enter()?;
        let root=PrivateRoot::open(path)?;
        root.verify_database_family()?;
        let f=open_checked(&root.path.join(DB),false,true)?;
        if f.metadata().map_err(|_|StoreError::Guard("DATABASE_PATH_INFO"))?.len()==0{return guard("EMPTY_DATABASE");}
        drop(f);
        let db=connect(&root)?;
        if version(&db)?!=academic_schema::ACADEMIC_VERSION{return guard("UNKNOWN_SCHEMA");}
        durable_settings(&db,false)?;
        academic_schema::verify_academic(&db)?;
        academic_lifecycle::view(&db)?;
        root.verify_database_family()?;
        academic_custody::verify_if_present(&root,&db)?;
        Ok(Self{db,root,blocked:false})
    }
    fn guarded<T>(&mut self,f:impl FnOnce(&mut Connection)->StoreResult<T>)->StoreResult<T>{
        if self.blocked{return guard("CUSTODY_RECONCILE_REQUIRED");}
        let _scope=OwnerScope::enter()?;
        if let Err(e)=self.root.verify_database_family().and_then(|_|academic_custody::verify_if_present(&self.root,&self.db)){self.blocked=true;return Err(e);}
        let out=f(&mut self.db);
        if self.root.verify_database_family().and_then(|_|academic_custody::verify_if_present(&self.root,&self.db)).is_err(){self.blocked=true;return guard("CUSTODY_RECONCILE_REQUIRED");}
        out
    }
    // Trusted synthetic fixture preparation only; never a renderer command.
    pub fn seed_synthetic_custody(&mut self,now:i64)->StoreResult<()>{academic_custody::seed(self,now)}
    // Trusted synthetic core only; not a renderer path API.
    pub fn create_backup(&mut self,root:&Path,k:&str)->StoreResult<AcademicBackupReceipt>{academic_backup::create_backup(self,root,k)}
    pub fn validate_backup(path:&Path)->StoreResult<AcademicBackupReceipt>{academic_backup::validate_backup(path)}
    pub fn stage_restore(bundle:&Path,root:&Path,k:&str)->StoreResult<AcademicBackupReceipt>{academic_backup::stage_restore(bundle,root,k)}
    pub fn validate_generation(path:&Path)->StoreResult<AcademicBackupReceipt>{academic_backup::validate_generation(path)}
    pub fn view(&mut self)->StoreResult<View>{
        self.guarded(|db|{
            let tx=db.transaction_with_behavior(crate::TransactionBehavior::Deferred)?;
            let v=academic_lifecycle::view(&tx)?;
            tx.commit()?;Ok(v)
        })
    }
    pub fn execute(&mut self,id:&str,action:Action,review:&str,confirmed:bool,now:i64)->StoreResult<AcademicReceipt>{
        self.guarded(|db|academic_lifecycle::execute(db,id,action,review,confirmed,now))
    }
    pub fn close(self)->StoreResult<()>{
        let _scope=OwnerScope::enter()?;
        let Self{db,root,blocked}=self;
        let before=root.verify_database_family().and_then(|_|academic_custody::verify_if_present(&root,&db));
        db.close().map_err(|(_db,e)|StoreError::Sql(e))?;
        root.verify_database_family()?;
        if blocked||before.is_err(){return guard("CUSTODY_RECONCILE_REQUIRED");}
        Ok(())
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    fn path(name:&str)->std::path::PathBuf{
        std::path::PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner")).join(name)
    }
    #[test] fn guarded_archive_restart_restore_review(){
        let p=path("p1-fx06-guarded");
        let mut s=AcademicStore::create_new(&p,1).unwrap();
        let before=s.view().unwrap();
        let receipt=s.execute("archive",Action::Archive,&before.review_digest,true,2).unwrap();
        let archived=s.view().unwrap();assert!(archived.archived);
        assert_eq!((archived.active_work,archived.pending_reminders,archived.completed_history),(0,0,1));
        s.close().unwrap();
        let mut s=AcademicStore::open_existing(&p).unwrap();
        assert_eq!(s.view().unwrap(),archived);
        assert_eq!(s.execute("archive",Action::Archive,&before.review_digest,true,3).unwrap(),receipt);
        s.execute("restore",Action::Restore,&archived.review_digest,true,3).unwrap();
        let restored=s.view().unwrap();assert_eq!((restored.module_id,restored.active_work,restored.pending_reminders),("M1",1,0));
        s.execute("review",Action::ReviewReminder,&restored.review_digest,true,4).unwrap();
        assert_eq!(s.view().unwrap().reminder_generation,3);
        s.close().unwrap();
        let mut s=AcademicStore::open_existing(&p).unwrap();
        assert_eq!(s.view().unwrap().pending_reminders,1);s.close().unwrap();
    }
    #[test] fn p0_and_p1_profiles_remain_separate(){
        let p=path("p1-profile-guarded");
        AcademicStore::create_new(&p,1).unwrap().close().unwrap();
        assert!(matches!(PrivateStore::open_existing(&p),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        let q=path("p1-p0-profile-guarded");
        PrivateStore::create_new(&q,1).unwrap().close().unwrap();
        assert!(matches!(AcademicStore::open_existing(&q),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        PrivateStore::open_existing(&q).unwrap().close().unwrap();
    }
    #[test] fn bad_sidecar_blocks_mutation_and_retry(){
        let p=path("p1-sidecar-guarded");
        let mut s=AcademicStore::create_new(&p,1).unwrap();let v=s.view().unwrap();
        std::fs::create_dir(p.join("store.sqlite-journal")).unwrap();
        assert!(matches!(s.execute("one",Action::Archive,&v.review_digest,true,2),Err(StoreError::Guard("PATH_TYPE"))));
        assert!(matches!(s.view(),Err(StoreError::Guard("CUSTODY_RECONCILE_REQUIRED"))));
        // Remove only our deliberately generated empty test directory.
        std::fs::remove_dir(p.join("store.sqlite-journal")).unwrap();
        assert!(matches!(s.close(),Err(StoreError::Guard("CUSTODY_RECONCILE_REQUIRED"))));
        let mut s=AcademicStore::open_existing(&p).unwrap();assert_eq!(s.view().unwrap(),v);s.close().unwrap();
    }
}
