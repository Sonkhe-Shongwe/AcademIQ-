//! Bounded ANE Windows journal custody candidate. No renderer, presenter or OS effects.
//! Reuse existing protected ACL/handle boundary; no token mutation or elevation.
//! This is a trusted-core storage seam, not a production host or target proof.
use super::*;
use crate::{integrity, schema};
use rusqlite::{Transaction, TransactionBehavior, params};

const SCHEMA: &str = include_str!("ane_journal_schema.sql");
const RECOVER: &str = "UPDATE attempt SET state='UNKNOWN' WHERE state IN ('ISSUED','PRESENTED'); UPDATE settlement SET outcome='UNKNOWN' WHERE outcome='PENDING'";

fn ordinary_owner() -> StoreResult<()> {
    no_thread_token()?;
    let token = process_token(TOKEN_QUERY)?;
    let user = UserSid::current()?;
    if !OwnerInfo::read(&token)?.matches(user.ptr()) { return guard("ANE_OWNER_REQUIRED"); }
    let mut elevated = 1u32;
    let mut returned = 0u32;
    if unsafe { GetTokenInformation(token.as_raw_handle(), 20,
        (&mut elevated as *mut u32).cast(), 4, &mut returned) } == 0
        || returned != 4 || elevated != 0 { return guard("ANE_STANDARD_USER_REQUIRED"); }
    Ok(())
}
fn verify_identity(db: &Connection, workspace: &str) -> StoreResult<()> {
    let reference = Connection::open_in_memory()?;
    reference.execute_batch(SCHEMA)?;
    if schema(db)? != schema(&reference)? { return guard("ANE_JOURNAL_SCHEMA"); }
    let mut stmt = db.prepare("SELECT workspace FROM identity LIMIT 2")?;
    let ids = stmt.query_map([], |r| r.get::<_,String>(0))?.collect::<Result<Vec<_>,_>>()?;
    if ids.len() != 1 || ids[0] != workspace { return guard("ANE_JOURNAL_IDENTITY"); }
    Ok(())
}
fn check_root(root: &PrivateRoot) -> StoreResult<()> {
    check_acl(root._ancestors.last().ok_or(StoreError::Guard("PATH_OPEN"))?, &root.user, true)
}
fn member(root: &PrivateRoot, name: &str, create: bool) -> StoreResult<PrivateRoot> {
    check_root(root)?;
    let path = root.path.join(name);
    if create {
        let child = PrivateRoot::create_new(&path)?;
        reserve_database(&child)?;
        Ok(child)
    } else { PrivateRoot::open(&path) }
}
fn journal_settings(db: &Connection) -> StoreResult<()> {
    db.busy_timeout(Duration::ZERO)?;
    db.pragma_update(None,"synchronous","FULL")?;
    let fk: i64 = db.pragma_query_value(None,"foreign_keys",|r|r.get(0))?;
    let sync: i64 = db.pragma_query_value(None,"synchronous",|r|r.get(0))?;
    let mode: String = db.pragma_query_value(None,"journal_mode",|r|r.get(0))?;
    if fk != 1 || sync != 2 || !mode.eq_ignore_ascii_case("delete") {
        return guard("ANE_JOURNAL_SETTINGS");
    }
    Ok(())
}

/// Keep the journal connection, then the exclusive lease, then custody handles
/// alive in drop order. Only a trusted host may choose the generated fixture
/// root. No public SQL/renderer interface or automatic migration.
pub(crate) struct AneJournalStorage {
    db: Connection,
    _lease: Connection,
    journal_root: PrivateRoot,
    lease_root: PrivateRoot,
    root: PrivateRoot,
    workspace: String,
    blocked: bool,
}
impl AneJournalStorage {
    pub(crate) fn open(path: &Path, workspace: &str, create: bool) -> StoreResult<Self> {
        if workspace.is_empty() || workspace.len() > 256 { return guard("ANE_JOURNAL_IDENTITY"); }
        ordinary_owner()?;
        let root = if create { PrivateRoot::create_new(path)? } else { PrivateRoot::open(path)? };
        let lease_root = member(&root,"lease",create)?;
        let lease = connect(&lease_root)?;
        journal_settings(&lease)?;
        if !schema(&lease)?.is_empty() { return guard("ANE_LEASE_SCHEMA"); }
        integrity(&lease)?;
        lease.execute_batch("BEGIN IMMEDIATE").map_err(|_|StoreError::Guard("ANE_LEASE_BUSY"))?;
        lease_root.verify_database_family()?;
        let journal_root = member(&root,"journal",create)?;
        let mut db = connect(&journal_root)?;
        journal_settings(&db)?;
        if create {
            let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
            tx.execute_batch(SCHEMA)?;
            tx.execute("INSERT INTO identity VALUES(?)",params![workspace])?;
            verify_identity(&tx,workspace)?;
            tx.commit()?;
        }
        verify_identity(&db,workspace)?;
        integrity(&db)?;
        let mut out = Self { db, _lease:lease, journal_root, lease_root, root,
            workspace:workspace.to_owned(), blocked:false };
        // Never infer absence from process exit. Preserve closed/unknown history.
        out.transaction(|tx| { tx.execute_batch(RECOVER)?; Ok(()) })?;
        Ok(out)
    }
    fn boundary(&self) -> StoreResult<()> {
        if self.blocked { return guard("ANE_JOURNAL_BLOCKED"); }
        ordinary_owner()?;
        check_root(&self.root)?;
        self.lease_root.verify_database_family()?;
        self.journal_root.verify_database_family()
    }
    /// Synchronous trusted crate-only operation. The existing reminder controller
    /// must own scope, generation, policy and issue decisions. No adapter calls
    /// or untrusted callbacks inside the SQLite transaction.
    pub(crate) fn transaction<T>(&mut self, f: impl FnOnce(&Transaction<'_>) -> StoreResult<T>) -> StoreResult<T> {
        if let Err(e) = self.boundary() { self.blocked=true; return Err(e); }
        let result = (|| {
            let tx = self.db.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let value = f(&tx)?;
            verify_identity(&tx,&self.workspace)?;
            tx.commit()?;
            Ok(value)
        })();
        if let Err(e) = self.boundary() { self.blocked=true; return Err(e); }
        if result.is_err() { self.blocked=true; }
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(name: &str) -> PathBuf {
        PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use separately authorised target runner")).join(name)
    }
    #[test]
    #[ignore = "requires separately authorised ordinary-user Windows target"]
    fn exclusive_lease_and_conservative_restart() {
        let path=fixture("ane-private-journal");
        let mut s=AneJournalStorage::open(&path,"synthetic",true).unwrap();
        s.transaction(|tx| {
            for (id,state) in [("a","ISSUED"),("b","PRESENTED"),("c","CLOSED")] {
                tx.execute("INSERT INTO attempt VALUES(?,1,1,10,?)",params![id,state])?;
            }
            tx.execute("INSERT INTO settlement VALUES('r','a',1,1,10,'STOP',NULL,'PENDING')",[])?;
            Ok(())
        }).unwrap();
        assert!(AneJournalStorage::open(&path,"synthetic",false).is_err());
        drop(s);
        assert!(AneJournalStorage::open(&path,"wrong",false).is_err());
        let mut s=AneJournalStorage::open(&path,"synthetic",false).unwrap();
        s.transaction(|tx| {
            let mut stmt=tx.prepare("SELECT state FROM attempt ORDER BY occurrence")?;
            let states=stmt.query_map([],|r|r.get::<_,String>(0))?.collect::<Result<Vec<_>,_>>()?;
            assert_eq!(states,vec!["UNKNOWN".to_owned(),"UNKNOWN".to_owned(),"CLOSED".to_owned()]);
            assert_eq!(tx.query_row("SELECT outcome FROM settlement",[],|r|r.get::<_,String>(0))?,"UNKNOWN");
            Ok(())
        }).unwrap();
    }
}
