//! Synthetic Windows SQLite custody integration. Trusted generated paths only.
//! No arbitrary SQL or paths cross a renderer boundary. No live import/restore,
//! concurrent process lease, encryption, same-user/admin isolation or VFS claim.
use super::*;
use crate::{prepare_schema, verify_current, version, SCHEMA_VERSION, transaction::{self, Receipt}};
use rusqlite::{Connection, OpenFlags};
use std::time::Duration;

const DB: &str = "store.sqlite";

// Only a new file in the verified private root. Explicit owner/DACL avoids
// relying on the elevated token's default owner for the main database.
fn reserve_database(root: &PrivateRoot) -> StoreResult<()> {
    check_acl(root._ancestors.last().ok_or(StoreError::Guard("PATH_OPEN"))?, &root.user, true)?;
    let sd=descriptor(&private_sddl(&root.user,false)?)?;
    let attrs=security_attributes(&sd);
    let h=unsafe { CreateFileW(wide(&root.path.join(DB))?.as_ptr(),0x40000000,0,&attrs,1,0x80,null_mut()) };
    if h.is_null() || h as isize == -1 { return guard("DATABASE_RESERVATION"); }
    let f=unsafe { File::from_raw_handle(h) };
    f.sync_all().map_err(|_|StoreError::Guard("DATABASE_RESERVATION_SYNC"))?;
    drop(f);
    root.verify_database_family()
}
fn connect(root: &PrivateRoot) -> StoreResult<Connection> {
    root.verify_database_family()?;
    let db=Connection::open_with_flags(root.path.join(DB),OpenFlags::SQLITE_OPEN_READ_WRITE)?;
    db.busy_timeout(Duration::from_millis(1000))?;
    db.pragma_update(None,"foreign_keys",true)?;
    let fk:i64=db.query_row("PRAGMA foreign_keys",[],|r|r.get(0))?;
    if fk!=1 { return guard("FOREIGN_KEYS_DISABLED"); }
    Ok(db)
}
fn durable_settings(db:&Connection, fresh:bool)->StoreResult<()> {
    let mode:String=if fresh {
        db.query_row("PRAGMA journal_mode=WAL",[],|r|r.get(0))?
    } else { db.query_row("PRAGMA journal_mode",[],|r|r.get(0))? };
    if !mode.eq_ignore_ascii_case("wal") { return guard("DATABASE_JOURNAL_MODE"); }
    db.pragma_update(None,"synchronous","FULL")?;
    let full:i64=db.query_row("PRAGMA synchronous",[],|r|r.get(0))?;
    if full!=2 { return guard("DATABASE_SYNCHRONOUS"); }
    Ok(())
}
fn verify_fixture(db:&Connection)->StoreResult<()> {
    verify_current(db)?;
    let count:i64=db.query_row("SELECT count(*) FROM workspace",[],|r|r.get(0))?;
    let known:i64=db.query_row("SELECT count(*) FROM workspace WHERE id='p0-fixture' AND zone='UTC'",[],|r|r.get(0))?;
    if count!=1 || known!=1 { return guard("UNKNOWN_WORKSPACE"); }
    Ok(())
}

/// Single trusted synthetic session. Connection drops before root handles.
/// Root/files checked before and after commands; this is not an atomic VFS
/// security check. A post-operation custody failure requires reconciliation,
/// never a blind retry or a claim that the committed transaction rolled back.
pub struct PrivateStore {
    db: Connection,
    root: PrivateRoot,
    blocked: bool,
}
impl PrivateStore {
    pub fn create_new(path:&Path,now:i64)->StoreResult<Self> {
        if now<0 { return guard("INVALID_CLOCK"); }
        let root=PrivateRoot::create_new(path)?;
        reserve_database(&root)?;
        let mut db=connect(&root)?;
        durable_settings(&db,true)?;
        root.verify_database_family()?;
        prepare_schema(&mut db,now)?;
        transaction::initialize_fixture(&mut db)?;
        root.verify_database_family()?;
        verify_fixture(&db)?;
        Ok(Self { db,root,blocked:false })
    }

    pub fn open_existing(path:&Path)->StoreResult<Self> {
        let root=PrivateRoot::open(path)?;
        root.verify_database_family()?;
        // Do not permit SQLite to initialize an empty/missing replacement.
        let file=open_checked(&root.path.join(DB),false,true)?;
        if file.metadata().map_err(|_|StoreError::Guard("DATABASE_PATH_INFO"))?.len()==0 {
            return guard("EMPTY_DATABASE");
        }
        drop(file);
        let db=connect(&root)?;
        if version(&db)?!=SCHEMA_VERSION { return guard("UNKNOWN_SCHEMA"); }
        durable_settings(&db,false)?;
        verify_fixture(&db)?;
        root.verify_database_family()?;
        Ok(Self { db,root,blocked:false })
    }

    pub fn rename(&mut self,id:&str,expected:i64,name:&str,now:i64)->StoreResult<Receipt> {
        if self.blocked { return guard("CUSTODY_RECONCILE_REQUIRED"); }
        if let Err(e)=self.root.verify_database_family() {
            self.blocked=true;
            return Err(e);
        }
        let outcome=transaction::rename_fixture(&mut self.db,id,expected,name,now);
        if self.root.verify_database_family().is_err() {
            self.blocked=true;
            return guard("CUSTODY_RECONCILE_REQUIRED");
        }
        outcome
    }

    pub fn close(self)->StoreResult<()> {
        let Self { db,root,blocked }=self;
        let before=root.verify_database_family();
        let result=db.close().map_err(|(_db,e)|StoreError::Sql(e));
        result?;
        root.verify_database_family()?;
        if blocked || before.is_err() { return guard("CUSTODY_RECONCILE_REQUIRED"); }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs,path::PathBuf};
    fn fixture(name:&str)->PathBuf {
        PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner")).join(name)
    }
    fn state(db:&Connection)->(i64,i64,i64) {
        (db.query_row("SELECT version FROM workspace",[],|r|r.get(0)).unwrap(),
         db.query_row("SELECT count(*) FROM operation_receipt",[],|r|r.get(0)).unwrap(),
         db.query_row("SELECT count(*) FROM domain_event",[],|r|r.get(0)).unwrap())
    }
    #[test] fn private_store_persists_and_replays() {
        let p=fixture("custody-persist");
        let mut a=PrivateStore::create_new(&p,0).unwrap();
        assert_eq!(state(&a.db),(1,0,0));
        let first=a.rename("one",1,"Private fixture",1).unwrap();
        assert_eq!(first.version,2);
        assert_eq!(state(&a.db),(2,1,1));
        a.close().unwrap();
        let mut b=PrivateStore::open_existing(&p).unwrap();
        assert_eq!(b.rename("one",1,"Private fixture",2).unwrap(),first);
        assert_eq!(state(&b.db),(2,1,1));
        assert_eq!(b.db.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Private fixture");
        b.close().unwrap();
        println!("PRIVATE_SQLITE_REPLAY_VERIFIED");
    }
    #[test] fn validates_real_wal_and_shm() {
        let p=fixture("custody-wal");
        let mut a=PrivateStore::create_new(&p,0).unwrap();
        a.rename("one",1,"WAL fixture",1).unwrap();
        for n in ["store.sqlite-wal","store.sqlite-shm"] {
            assert!(p.join(n).is_file(),"SQLite sidecar absent");
        }
        a.root.verify_database_family().unwrap();
        a.close().unwrap();
        let b=PrivateStore::open_existing(&p).unwrap();
        assert_eq!(state(&b.db),(2,1,1));
        b.close().unwrap();
        println!("PRIVATE_SQLITE_SIDECARS_VERIFIED");
    }
    #[test] fn refuses_existing_root() {
        let p=fixture("custody-existing");
        let a=PrivateStore::create_new(&p,0).unwrap();
        a.close().unwrap();
        let before=fs::read(p.join(DB)).unwrap();
        assert!(matches!(PrivateStore::create_new(&p,1),Err(StoreError::Guard("PRIVATE_CREATE"))));
        assert_eq!(fs::read(p.join(DB)).unwrap(),before);
    }
    #[test] fn refuses_missing_database_without_creation() {
        let p=fixture("custody-missing");
        let r=PrivateRoot::create_new(&p).unwrap(); drop(r);
        assert!(matches!(PrivateStore::open_existing(&p),Err(StoreError::Guard("DATABASE_PATH_OPEN"))));
        assert!(!p.join(DB).exists());
    }
    #[test] fn refuses_empty_database_without_initialization() {
        let p=fixture("custody-empty");
        let r=PrivateRoot::create_new(&p).unwrap();
        reserve_database(&r).unwrap(); drop(r);
        assert!(matches!(PrivateStore::open_existing(&p),Err(StoreError::Guard("EMPTY_DATABASE"))));
        assert_eq!(fs::metadata(p.join(DB)).unwrap().len(),0);
    }
    #[test] fn refuses_hardlinked_main_before_sqlite_open() {
        let p=fixture("custody-hardlink");
        PrivateStore::create_new(&p,0).unwrap().close().unwrap();
        let before=fs::read(p.join(DB)).unwrap();
        fs::hard_link(p.join(DB),p.join("alias")).unwrap();
        assert!(matches!(PrivateStore::open_existing(&p),Err(StoreError::Guard("HARD_LINK"))));
        assert_eq!(fs::read(p.join(DB)).unwrap(),before);
    }
    #[test] fn refuses_wrong_type_sidecar_before_sqlite_open() {
        let p=fixture("custody-sidecar");
        PrivateStore::create_new(&p,0).unwrap().close().unwrap();
        let before=fs::read(p.join(DB)).unwrap();
        fs::create_dir(p.join("store.sqlite-journal")).unwrap();
        assert!(matches!(PrivateStore::open_existing(&p),Err(StoreError::Guard("PATH_TYPE"))));
        assert_eq!(fs::read(p.join(DB)).unwrap(),before);
    }
    #[test] fn rechecks_family_before_mutation_and_blocks_retry() {
        let p=fixture("custody-recheck");
        let mut a=PrivateStore::create_new(&p,0).unwrap();
        fs::create_dir(p.join("store.sqlite-journal")).unwrap();
        assert!(matches!(a.rename("one",1,"Never applied",1),Err(StoreError::Guard("PATH_TYPE"))));
        assert!(matches!(a.rename("one",1,"Never applied",1),Err(StoreError::Guard("CUSTODY_RECONCILE_REQUIRED"))));
        assert_eq!(state(&a.db),(1,0,0));
        drop(a);
        println!("PRIVATE_SQLITE_PREMUTATION_REJECTED");
    }
    #[test] fn refuses_nonfixture_workspace() {
        let p=fixture("custody-foreign");
        let a=PrivateStore::create_new(&p,0).unwrap();
        a.db.execute("INSERT INTO workspace VALUES('foreign','Other','UTC',1)",[]).unwrap();
        a.close().unwrap();
        assert!(matches!(PrivateStore::open_existing(&p),Err(StoreError::Guard("UNKNOWN_WORKSPACE"))));
    }
    #[test] fn rejects_invalid_clock_before_creation() {
        let p=fixture("custody-clock");
        assert!(matches!(PrivateStore::create_new(&p,-1),Err(StoreError::Guard("INVALID_CLOCK"))));
        assert!(!p.exists());
    }
}
