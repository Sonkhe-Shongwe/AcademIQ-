//! Child of the copied P0 private_store module. No tracked P0/P1 changes.
//! Fixed synthetic store, trusted generated paths only; no renderer paths.
use super::*;
use crate::{fx09_schema,fx09_fixture,fx09_overview};
pub use crate::fx09_overview::{Overview,Row,FIXTURE_DAY,FIXTURE_ZONE,BUCKETS};
pub struct Fx09Store{db:Connection,root:PrivateRoot,blocked:bool}
impl Fx09Store{
    pub fn create_new(path:&Path)->StoreResult<Self>{
        let _scope=OwnerScope::enter()?;
        let root=PrivateRoot::create_new(path)?;
        reserve_database(&root)?;
        let mut db=connect(&root)?;
        durable_settings(&db,true)?;
        root.verify_database_family()?;
        fx09_schema::prepare_fx09(&mut db,fx09_fixture::FIXTURE_NOW)?;
        fx09_fixture::seed_fx09(&mut db)?;
        fx09_schema::verify_fx09(&db)?;
        fx09_overview::read_fx09(&db)?;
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
        if version(&db)?!=fx09_schema::ACADEMIC_VERSION{return guard("UNKNOWN_SCHEMA");}
        durable_settings(&db,false)?;
        fx09_schema::verify_fx09(&db)?;
        fx09_overview::read_fx09(&db)?;
        root.verify_database_family()?;
        Ok(Self{db,root,blocked:false})
    }
    pub fn view(&mut self)->StoreResult<Overview>{
        if self.blocked{return guard("CUSTODY_RECONCILE_REQUIRED");}
        let _scope=OwnerScope::enter()?;
        if let Err(e)=self.root.verify_database_family(){self.blocked=true;return Err(e);}
        let result=(||{
            let tx=self.db.transaction_with_behavior(crate::TransactionBehavior::Deferred)?;
            fx09_schema::verify_fx09(&tx)?;
            let v=fx09_overview::read_fx09(&tx)?;
            tx.commit()?;Ok(v)
        })();
        if self.root.verify_database_family().is_err(){self.blocked=true;return guard("CUSTODY_RECONCILE_REQUIRED");}
        if result.is_err(){self.blocked=true;}
        result
    }
    pub fn close(self)->StoreResult<()>{
        let _scope=OwnerScope::enter()?;
        let Self{db,root,blocked}=self;
        let before=root.verify_database_family();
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
    #[test] fn fx09_guarded_restart_and_read_only(){
        let p=path("p2-fx09-restart");
        let mut s=Fx09Store::create_new(&p).unwrap();
        let before=s.db.total_changes();let v=s.view().unwrap();
        assert_eq!(v.counts,[1,1,2,2]);assert_eq!(s.view().unwrap(),v);assert_eq!(s.db.total_changes(),before);
        s.close().unwrap();
        let mut s=Fx09Store::open_existing(&p).unwrap();assert_eq!(s.view().unwrap(),v);s.close().unwrap();
    }
    #[test] fn fx09_previous_profile_refusal(){
        let p=path("p2-fx09-p0-profile");
        PrivateStore::create_new(&p,0).unwrap().close().unwrap();
        assert!(matches!(Fx09Store::open_existing(&p),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        PrivateStore::open_existing(&p).unwrap().close().unwrap();
        let q=path("p2-fx09-v12-profile");
        Fx09Store::create_new(&q).unwrap().close().unwrap();
        assert!(matches!(PrivateStore::open_existing(&q),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        Fx09Store::open_existing(&q).unwrap().close().unwrap();
    }
    #[test] fn fx09_sidecar_failure_fences_retry(){
        let p=path("p2-fx09-sidecar");let mut s=Fx09Store::create_new(&p).unwrap();let v=s.view().unwrap();
        let side=p.join("store.sqlite-journal");std::fs::create_dir(&side).unwrap();
        assert!(matches!(s.view(),Err(StoreError::Guard("PATH_TYPE"))));
        assert!(matches!(s.view(),Err(StoreError::Guard("CUSTODY_RECONCILE_REQUIRED"))));
        // Remove only this intentionally generated empty fault fixture directory.
        std::fs::remove_dir(&side).unwrap();
        assert!(matches!(s.close(),Err(StoreError::Guard("CUSTODY_RECONCILE_REQUIRED"))));
        let mut s=Fx09Store::open_existing(&p).unwrap();assert_eq!(s.view().unwrap(),v);s.close().unwrap();
    }
}
