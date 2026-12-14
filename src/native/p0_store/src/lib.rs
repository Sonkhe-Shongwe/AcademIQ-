//! Trusted-core P0 foundation. Never expose Connection or SQL to renderer.
//! Native private path guard remains separate from SQLite opening and restore.
use rusqlite::{Connection, TransactionBehavior, params};
use sha2::{Digest, Sha256};

const SQL: [&str; 2] = [
    include_str!("../migrations/001.sql"),
    include_str!("../migrations/002.sql"),
];
const HASHES: [&str; 2] = [
    "49775a8e6f245d19d6bb1d2ceb72bfe6200356a9535b5f296e9fe118965c09e1",
    "331b1017fbaf95275031b5a12b76f196f5884a9b7fe630a00d196c56ddac4338",
];
pub const SCHEMA_VERSION: i64 = 2;

#[derive(Debug)]
pub enum StoreError {
    Sql(rusqlite::Error),
    Guard(&'static str),
}
impl From<rusqlite::Error> for StoreError {
    fn from(error: rusqlite::Error) -> Self { Self::Sql(error) }
}
pub type StoreResult<T> = Result<T, StoreError>;

fn digest(text: &str) -> String {
    Sha256::digest(text.as_bytes()).iter().map(|b| format!("{b:02x}")).collect::<Vec<_>>().join("")
}
fn migration(i: usize) -> StoreResult<String> {
    let sql = SQL[i].replace("\r\n", "\n");
    if digest(&sql) != HASHES[i] {
        return Err(StoreError::Guard("MIGRATION_SOURCE_HASH"));
    }
    Ok(sql)
}
fn version(db: &Connection) -> StoreResult<i64> {
    Ok(db.query_row("PRAGMA user_version", [], |r| r.get(0))?)
}
fn integrity(db: &Connection) -> StoreResult<()> {
    let mut stmt = db.prepare("PRAGMA integrity_check")?;
    let rows = stmt.query_map([], |r| r.get::<_, String>(0))?.collect::<Result<Vec<_>, _>>()?;
    if rows.len() != 1 || rows[0] != "ok" {
        return Err(StoreError::Guard("DATABASE_INTEGRITY"));
    }
    if db.prepare("PRAGMA foreign_key_check")?.exists([])? {
        return Err(StoreError::Guard("FOREIGN_KEY_INTEGRITY"));
    }
    Ok(())
}
type SchemaRow = (String, String, String, Option<String>);
fn schema(db: &Connection) -> StoreResult<Vec<SchemaRow>> {
    let mut stmt = db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE substr(lower(name),1,7) <> 'sqlite_' ORDER BY type,name")?;
    let rows = stmt.query_map([], |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}
fn verify_current(db: &Connection) -> StoreResult<()> {
    if version(db)? != SCHEMA_VERSION { return Err(StoreError::Guard("UNKNOWN_SCHEMA")); }
    let mut stmt = db.prepare("SELECT version,checksum FROM schema_migration ORDER BY version")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?,r.get::<_, String>(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    if rows.len() != HASHES.len() || rows.iter().enumerate().any(|(i,(v,h))| *v != (i+1) as i64 || h != HASHES[i]) {
        return Err(StoreError::Guard("MIGRATION_LEDGER"));
    }
    let reference = Connection::open_in_memory()?;
    for i in 0..SQL.len() { reference.execute_batch(&migration(i)?)?; }
    if schema(db)? != schema(&reference)? {
        return Err(StoreError::Guard("SCHEMA_DRIFT"));
    }
    integrity(db)
}

/// Prepare an empty synthetic store or validate current schema on a trusted
/// core-owned connection. Existing v1 is deliberately refused until verified
/// backup/upgrade and Windows custody are implemented. No silent downgrade.
pub fn prepare_schema(db: &mut Connection, applied_at_ms: i64) -> StoreResult<()> {
    if !db.is_autocommit() { return Err(StoreError::Guard("ACTIVE_TRANSACTION")); }
    if applied_at_ms < 0 { return Err(StoreError::Guard("INVALID_CLOCK")); }
    db.pragma_update(None, "foreign_keys", true)?;
    db.busy_timeout(std::time::Duration::from_millis(1000))?;
    let fk: i64 = db.query_row("PRAGMA foreign_keys", [], |r| r.get(0))?;
    if fk != 1 { return Err(StoreError::Guard("FOREIGN_KEYS_DISABLED")); }
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    integrity(&tx)?;
    match version(&tx)? {
        0 => {
            if !schema(&tx)?.is_empty() { return Err(StoreError::Guard("UNKNOWN_SCHEMA")); }
            for (i, checksum) in HASHES.iter().enumerate() {
                tx.execute_batch(&migration(i)?)?;
                tx.execute("INSERT INTO schema_migration VALUES(?,?,?)", params![(i+1) as i64, checksum, applied_at_ms])?;
                tx.pragma_update(None, "user_version", (i+1) as i64)?;
            }
        }
        1 => return Err(StoreError::Guard("UPGRADE_REQUIRES_VERIFIED_BACKUP")),
        SCHEMA_VERSION => (),
        _ => return Err(StoreError::Guard("UNKNOWN_SCHEMA")),
    }
    verify_current(&tx)?;
    tx.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ready() -> Connection {
        let mut db=Connection::open_in_memory().unwrap();
        prepare_schema(&mut db, 0).unwrap();
        db
    }
    #[test] fn initializes_and_reopens() {
        let mut db=ready();
        assert_eq!(version(&db).unwrap(),2);
        prepare_schema(&mut db,1).unwrap();
        assert_eq!(db.query_row("SELECT count(*) FROM schema_migration",[],|r|r.get::<_,i64>(0)).unwrap(),2);
    }
    #[test] fn rejects_unknown_unversioned_schema() {
        let mut db=Connection::open_in_memory().unwrap();
        db.execute_batch("CREATE TABLE unexpected(x);").unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        assert_eq!(version(&db).unwrap(),0);
    }
    #[test] fn rejects_nonreserved_sqlite_prefix() {
        let mut db=Connection::open_in_memory().unwrap();
        db.execute_batch("CREATE TABLE sqliteXshadow(x);").unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
    }
    #[test] fn rejects_newer_schema() {
        let mut db=ready();
        db.pragma_update(None,"user_version",3).unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        assert_eq!(version(&db).unwrap(),3);
    }
    #[test] fn rejects_unbacked_upgrade() {
        let mut db=Connection::open_in_memory().unwrap();
        db.execute_batch(&migration(0).unwrap()).unwrap();
        db.execute("INSERT INTO schema_migration VALUES(1,?,0)",[HASHES[0]]).unwrap();
        db.pragma_update(None,"user_version",1).unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("UPGRADE_REQUIRES_VERIFIED_BACKUP"))));
        assert_eq!(version(&db).unwrap(),1);
    }
    #[test] fn rejects_tampered_ledger() {
        let mut db=ready();
        db.execute("UPDATE schema_migration SET checksum='wrong' WHERE version=2",[]).unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("MIGRATION_LEDGER"))));
    }
    #[test] fn rejects_schema_drift() {
        let mut db=ready();
        db.execute_batch("CREATE TABLE unexpected(x);").unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("SCHEMA_DRIFT"))));
    }
    #[test] fn enforces_foreign_keys() {
        let db=ready();
        assert!(db.execute("INSERT INTO custody_operation VALUES('c','missing','x','x','x','x',0)",[]).is_err());
    }
    #[test] fn rejects_nested_transaction() {
        let mut db=ready();
        db.execute_batch("BEGIN").unwrap();
        assert!(matches!(prepare_schema(&mut db,0),Err(StoreError::Guard("ACTIVE_TRANSACTION"))));
        db.execute_batch("ROLLBACK").unwrap();
    }
    #[test] fn bundled_version_is_exact() {
        let db=ready();
        assert_eq!(db.query_row("SELECT sqlite_version()",[],|r|r.get::<_,String>(0)).unwrap(),"3.54.1");
    }
}

// Trusted synthetic transaction slice; not a renderer command.
pub mod transaction;

// Synthetic v1 migration with verified pre-upgrade snapshot.
pub mod upgrade;

// Windows-only trusted synthetic storage path/ACL boundary.
#[cfg(windows)]
pub mod private_path;


// Synthetic engineering entry point, no product or target launch authority.
#[cfg(windows)]
pub fn serve_ane_journal_worker(path:&std::path::Path,workspace:&str,nonce:&str,create:bool)->StoreResult<()> {
    private_path::private_store::ane_private_journal::serve_ane_journal(path,workspace,nonce,create)
}


// Bounded synthetic Windows v16 custody worker. Not a production entry point.
#[cfg(windows)]
pub fn serve_v16_custody_worker(active:&std::path::Path,generations:&std::path::Path,nonce:&str)->StoreResult<()>{
    private_path::private_store::file_custody::v16_private_files::serve_v16_custody(active,generations,nonce)
}

#[cfg(windows)]
pub fn prepare_v16_fixture(path:&std::path::Path)->StoreResult<()>{
    private_path::private_store::file_custody::v16_private_files::prepare_v16_fixture(path)
}

// Explicit synthetic binary startup barrier. The owned parent must independently
// admit the exact child before sending this frame; the worker still checks its
// own ordinary-user token and protected storage boundary. No effects before it.
#[cfg(windows)]
pub fn await_worker_admission(nonce:&str)->StoreResult<()>{
    use std::io::Read;
    if nonce.len()!=32||!nonce.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){
        return Err(StoreError::Guard("ANE_STARTUP_NONCE"));
    }
    let mut frame=[0u8;42];
    std::io::stdin().lock().read_exact(&mut frame).map_err(|_|StoreError::Guard("ANE_STARTUP_READ"))?;
    if frame.as_slice()!=format!("AQ-ADMIT\t{nonce}\n").as_bytes(){
        return Err(StoreError::Guard("ANE_STARTUP_FRAME"));
    }
    Ok(())
}
