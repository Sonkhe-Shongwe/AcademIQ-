//! Synthetic v1->v2 migration, not a production file-opening or restore API.
//! Caller owns the isolated fixture directory. Windows ACL/custody follows.
use super::{Connection, StoreError, StoreResult, TransactionBehavior, HASHES, migration, version, integrity, schema, verify_current, params};
use rusqlite::OpenFlags;
use sha2::{Digest, Sha256};
use std::{fs, path::Path, time::Duration};

const LIMIT: u64 = 32*1024*1024;
fn guard<T>(s: &'static str) -> StoreResult<T> { Err(StoreError::Guard(s)) }
fn file_ok(p: &Path) -> StoreResult<()> {
    let m=fs::symlink_metadata(p).map_err(|_|StoreError::Guard("FIXTURE_FILE"))?;
    if !m.is_file() || m.file_type().is_symlink() || m.len()>LIMIT { return guard("FIXTURE_FILE"); }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if m.file_attributes() & 0x400 != 0 { return guard("FIXTURE_REPARSE"); }
    }
    Ok(())
}
fn verify_v1(db: &Connection) -> StoreResult<()> {
    if version(db)? != 1 { return guard("UNKNOWN_SCHEMA"); }
    let reference=Connection::open_in_memory()?;
    reference.execute_batch(&migration(0)?)?;
    if schema(db)? != schema(&reference)? { return guard("SCHEMA_DRIFT"); }
    let mut stmt=db.prepare("SELECT version,checksum FROM schema_migration ORDER BY version")?;
    let rows=stmt.query_map([],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,String>(1)?)))?.collect::<Result<Vec<_>,_>>()?;
    if rows.len()!=1 || rows[0].0!=1 || rows[0].1!=HASHES[0] { return guard("MIGRATION_LEDGER"); }
    integrity(db)?;
    let fixture: i64=db.query_row("SELECT count(*) FROM workspace WHERE id='p0-fixture' AND zone='UTC'",[],|r|r.get(0))?;
    let total: i64=db.query_row("SELECT count(*) FROM workspace",[],|r|r.get(0))?;
    if fixture!=1 || total!=1 { return guard("UNKNOWN_WORKSPACE"); }
    let pages: i64=db.query_row("PRAGMA page_count",[],|r|r.get(0))?;
    let size: i64=db.query_row("PRAGMA page_size",[],|r|r.get(0))?;
    if pages<=0 || size<=0 || (pages as u64).saturating_mul(size as u64)>LIMIT { return guard("SNAPSHOT_LIMIT"); }
    Ok(())
}
fn same_data(a: &Connection,b: &Connection) -> StoreResult<()> {
    // Canonical row order and explicit fields; JSON arrays preserve text values,
    // including JSON strings held in receipt and event columns.
    for sql in [
        "SELECT json_array(version,checksum,applied_at_ms) FROM schema_migration ORDER BY version",
        "SELECT json_array(id,name,zone,version) FROM workspace ORDER BY id",
        "SELECT json_array(workspace_id,command_id,operation,request_digest,result_json,committed_at_ms) FROM operation_receipt ORDER BY workspace_id,command_id",
        "SELECT json_array(workspace_id,seq,command_id,event_kind,entity_id,version,recorded_at_ms,payload_json) FROM domain_event ORDER BY workspace_id,seq",
        "SELECT json_array(id,workspace_id,kind,state,private_manifest_key,manifest_digest,attempt) FROM custody_operation ORDER BY id",
    ] {
        let mut sa=a.prepare(sql)?;
        let mut sb=b.prepare(sql)?;
        let mut ra=sa.query([])?;
        let mut rb=sb.query([])?;
        loop {
            match (ra.next()?,rb.next()?) {
                (None,None)=>break,
                (Some(x),Some(y)) if x.get::<_,String>(0)?==y.get::<_,String>(0)?=>(),
                _=>return guard("SNAPSHOT_DATA_MISMATCH"),
            }
        }
    }
    Ok(())
}
fn hash_file(p: &Path) -> StoreResult<String> {
    file_ok(p)?;
    let bytes=fs::read(p).map_err(|_|StoreError::Guard("SNAPSHOT_READ"))?;
    if bytes.len() as u64>LIMIT { return guard("SNAPSHOT_LIMIT"); }
    Ok(Sha256::digest(&bytes).iter().map(|b|format!("{b:02x}")).collect::<Vec<_>>().join(""))
}
/// Synthetic-only upgrade. Source name is fixed; backup attempt is never overwritten.
/// Snapshot is verified while the live connection holds its immediate write lock.
/// Error leaves the original schema and any staged snapshot available for inspection.
pub fn upgrade_fixture(root: &Path, attempt: u32, now: i64) -> StoreResult<String> {
    upgrade_inner(root,attempt,now,false)
}
fn upgrade_inner(root: &Path,attempt:u32,now:i64,fail_before_commit:bool) -> StoreResult<String> {
    if !root.is_absolute() || attempt==0 || now<0 { return guard("INVALID_INPUT"); }
    let m=fs::symlink_metadata(root).map_err(|_|StoreError::Guard("FIXTURE_DIRECTORY"))?;
    if !m.is_dir() || m.file_type().is_symlink() { return guard("FIXTURE_DIRECTORY"); }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if m.file_attributes() & 0x400 != 0 { return guard("FIXTURE_REPARSE"); }
    }
    let live=root.join("migration.sqlite");
    let backup=root.join(format!("pre-v2-{attempt:03}.sqlite"));
    file_ok(&live)?;
    let mut db=Connection::open_with_flags(&live,OpenFlags::SQLITE_OPEN_READ_WRITE)?;
    db.busy_timeout(Duration::from_millis(1000))?;
    db.pragma_update(None,"foreign_keys",true)?;
    db.pragma_update(None,"synchronous","FULL")?;
    let fk:i64=db.query_row("PRAGMA foreign_keys",[],|r|r.get(0))?;
    let sync:i64=db.query_row("PRAGMA synchronous",[],|r|r.get(0))?;
    if fk!=1 || sync!=2 { return guard("DATABASE_SETTINGS"); }
    let tx=db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    verify_v1(&tx)?;
    // Reserve a unique empty file. VACUUM INTO accepts an existing empty file.
    // Separate read-only connection can snapshot the committed v1 while tx
    // prevents a competing writer. No writes to live have been issued yet.
    fs::OpenOptions::new().write(true).create_new(true).open(&backup)
        .map_err(|_|StoreError::Guard("SNAPSHOT_RESERVATION"))?;
    {
        let reader=Connection::open_with_flags(&live,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        reader.busy_timeout(Duration::from_millis(1000))?;
        let output=backup.to_str().ok_or(StoreError::Guard("FIXTURE_PATH"))?;
        reader.execute("VACUUM INTO ?",[output])?;
    }
    {
        let saved=Connection::open_with_flags(&backup,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        verify_v1(&saved)?;
        same_data(&tx,&saved)?;
    }
    fs::OpenOptions::new().read(true).write(true).open(&backup)
        .and_then(|f|f.sync_all()).map_err(|_|StoreError::Guard("SNAPSHOT_SYNC"))?;
    let hash=hash_file(&backup)?;
    tx.execute_batch(&migration(1)?)?;
    tx.execute("INSERT INTO schema_migration VALUES(2,?,?)",params![HASHES[1],now])?;
    tx.pragma_update(None,"user_version",2)?;
    verify_current(&tx)?;
    if hash_file(&backup)?!=hash { return guard("SNAPSHOT_CHANGED"); }
    if fail_before_commit { return guard("INJECTED_MIGRATION_ROLLBACK"); }
    tx.commit()?;
    Ok(hash)
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::transaction::{initialize_fixture,rename_fixture};
    use std::path::PathBuf;
    fn root(name:&str)->PathBuf {
        let r=PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner")).join(name);
        fs::create_dir(&r).unwrap();
        r
    }
    fn seeded(name:&str)->PathBuf {
        let r=root(name);
        let p=r.join("migration.sqlite");
        fs::OpenOptions::new().write(true).create_new(true).open(&p).unwrap();
        let mut db=Connection::open(&p).unwrap();
        db.pragma_update(None,"foreign_keys",true).unwrap();
        db.execute_batch(&migration(0).unwrap()).unwrap();
        db.execute("INSERT INTO schema_migration VALUES(1,?,0)",[HASHES[0]]).unwrap();
        db.pragma_update(None,"user_version",1).unwrap();
        initialize_fixture(&mut db).unwrap();
        rename_fixture(&mut db,"one",1,"Before",1).unwrap();
        db.execute("INSERT INTO custody_operation VALUES('file','p0-fixture','FILE_PROMOTION','PREPARED','file','digest',0)",[]).unwrap();
        r
    }
    fn open(r:&Path)->Connection { Connection::open(r.join("migration.sqlite")).unwrap() }
    #[test] fn upgrade_preserves_data_and_snapshot() {
        let r=seeded("upgrade-success");
        let h=upgrade_fixture(&r,1,2).unwrap();
        assert_eq!(h,hash_file(&r.join("pre-v2-001.sqlite")).unwrap());
        let mut db=open(&r);
        crate::prepare_schema(&mut db,3).unwrap();
        let saved=Connection::open(r.join("pre-v2-001.sqlite")).unwrap();
        verify_v1(&saved).unwrap();
        assert_eq!(version(&db).unwrap(),2);
        assert_eq!(db.query_row("SELECT count(*) FROM custody_operation",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        assert_eq!(rename_fixture(&mut db,"one",1,"Before",3).unwrap().version,2);
        assert_eq!(db.query_row("SELECT count(*) FROM domain_event",[],|r|r.get::<_,i64>(0)).unwrap(),1);
    }
    #[test] fn rollback_and_retry_preserve_original_snapshot() {
        let r=seeded("upgrade-rollback");
        assert!(matches!(upgrade_inner(&r,1,2,true),Err(StoreError::Guard("INJECTED_MIGRATION_ROLLBACK"))));
        let saved=Connection::open(r.join("pre-v2-001.sqlite")).unwrap();
        let live=open(&r);
        verify_v1(&live).unwrap();
        same_data(&live,&saved).unwrap();
        drop(live);drop(saved);
        let h=hash_file(&r.join("pre-v2-001.sqlite")).unwrap();
        upgrade_fixture(&r,2,3).unwrap();
        assert_eq!(h,hash_file(&r.join("pre-v2-001.sqlite")).unwrap());
    }
    #[test] fn refuses_existing_backup() {
        let r=seeded("upgrade-existing");
        let p=r.join("pre-v2-001.sqlite");
        fs::write(&p,b"retain").unwrap();
        assert!(matches!(upgrade_fixture(&r,1,2),Err(StoreError::Guard("SNAPSHOT_RESERVATION"))));
        assert_eq!(fs::read(p).unwrap(),b"retain");
        assert_eq!(version(&open(&r)).unwrap(),1);
    }
    #[test] fn refuses_tampered_v1_ledger() {
        let r=seeded("upgrade-ledger");
        open(&r).execute("UPDATE schema_migration SET checksum='wrong'",[]).unwrap();
        assert!(matches!(upgrade_fixture(&r,1,2),Err(StoreError::Guard("MIGRATION_LEDGER"))));
        assert!(!r.join("pre-v2-001.sqlite").exists());
    }
    #[test] fn refuses_v1_schema_drift() {
        let r=seeded("upgrade-drift");
        open(&r).execute_batch("CREATE TABLE unwanted(x);").unwrap();
        assert!(matches!(upgrade_fixture(&r,1,2),Err(StoreError::Guard("SCHEMA_DRIFT"))));
        assert!(!r.join("pre-v2-001.sqlite").exists());
    }
    #[test] fn competing_writer_blocks_upgrade() {
        let r=seeded("upgrade-busy");
        let mut db=open(&r);
        let tx=db.transaction_with_behavior(TransactionBehavior::Immediate).unwrap();
        assert!(matches!(upgrade_fixture(&r,1,2),Err(StoreError::Sql(_))));
        assert!(!r.join("pre-v2-001.sqlite").exists());
        tx.rollback().unwrap();
        upgrade_fixture(&r,1,2).unwrap();
    }
    #[test] fn missing_source_not_created() {
        let r=root("upgrade-missing");
        assert!(matches!(upgrade_fixture(&r,1,2),Err(StoreError::Guard("FIXTURE_FILE"))));
        assert!(!r.join("migration.sqlite").exists());
    }
    #[test] fn refuses_newer_version() {
        let r=seeded("upgrade-newer");
        open(&r).pragma_update(None,"user_version",3).unwrap();
        assert!(matches!(upgrade_fixture(&r,1,2),Err(StoreError::Guard("UNKNOWN_SCHEMA"))));
        assert_eq!(version(&open(&r)).unwrap(),3);
    }
    #[test] fn wal_snapshot_contains_committed_rows() {
        let r=seeded("upgrade-wal");
        let mut db=open(&r);
        assert_eq!(db.query_row("PRAGMA journal_mode=WAL",[],|r|r.get::<_,String>(0)).unwrap(),"wal");
        db.pragma_update(None,"foreign_keys",true).unwrap();
        rename_fixture(&mut db,"two",2,"Wal",2).unwrap();
        upgrade_fixture(&r,1,3).unwrap();
        let saved=Connection::open(r.join("pre-v2-001.sqlite")).unwrap();
        assert_eq!(saved.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Wal");
        assert_eq!(saved.query_row("SELECT count(*) FROM operation_receipt",[],|r|r.get::<_,i64>(0)).unwrap(),2);
        assert_eq!(version(&saved).unwrap(),1);
    }
}
