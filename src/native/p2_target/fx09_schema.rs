//! Distinct synthetic FX-09 schema; stage only in the P2 copied store.
//! The Windows private store guard must own every file-backed connection.
use crate::{Connection, StoreError, StoreResult, TransactionBehavior, digest, integrity, schema, version, migration};
use rusqlite::params;

pub const ACADEMIC_VERSION: i64 = 12;
const EXTRA: [&str; 10] = [
    include_str!("../migrations/003.sql"),
    include_str!("../migrations/004.sql"),
    include_str!("../migrations/005.sql"),
    include_str!("../migrations/006.sql"),
    include_str!("../migrations/007.sql"),
    include_str!("../migrations/008.sql"),
    include_str!("../migrations/009.sql"),
    include_str!("../migrations/010.sql"),
    include_str!("../migrations/011.sql"),
    include_str!("../migrations/012.sql"),
];

const P2_HASHES: [&str; 5] = [
    "7ec43dc4cbd963cc7e56da6fcb8ed56d53958619364e3671d9b12df0e9a155ee",
    "70e816a1bf1c1e68f87ad716e9dfad3442e37422da9c7746684c0ea93dd2d8df",
    "60413b4ca37d50d3e36337e3ceece98e104df21a4652bd44640ef437ac9ec322",
    "617a722c4dbe95e53959d941fbd41b3cb5dafa075556bfc5ca95c0bbcd525b68",
    "0afcd3d8980936250bd583da3bf3f2339d0cb6d0052ea2029a60e65fbc25cf47",
];

fn sql(i: usize) -> StoreResult<String> {
    if i < 2 { return migration(i); }
    let source=EXTRA.get(i-2).map(|s|s.replace("\r\n","\n")).ok_or(StoreError::Guard("UNKNOWN_SCHEMA"))?;
    if i>=7 && digest(&source)!=P2_HASHES[i-7] {return Err(StoreError::Guard("MIGRATION_SOURCE_HASH"));}
    Ok(source)
}

pub(super) fn verify_fx09(db: &Connection) -> StoreResult<()> {
    if version(db)? != ACADEMIC_VERSION {
        return Err(StoreError::Guard("UNKNOWN_SCHEMA"));
    }
    let mut stmt = db.prepare("SELECT version,checksum FROM schema_migration ORDER BY version")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?
        .collect::<Result<Vec<_>, _>>()?;
    if rows.len() != ACADEMIC_VERSION as usize {
        return Err(StoreError::Guard("MIGRATION_LEDGER"));
    }
    let reference = Connection::open_in_memory()?;
    for (i, (v, checksum)) in rows.iter().enumerate() {
        let source = sql(i)?;
        if *v != (i+1) as i64 || *checksum != digest(&source) {
            return Err(StoreError::Guard("MIGRATION_LEDGER"));
        }
        reference.execute_batch(&source)?;
    }
    if schema(db)? != schema(&reference)? {
        return Err(StoreError::Guard("SCHEMA_DRIFT"));
    }
    integrity(db)
}

// Fresh synthetic databases only. Existing v1-v11, unknown future versions,
// unversioned nonempty stores and schema drift fail closed. No automatic
// production migration or downgrade path is introduced by this module.
pub(super) fn prepare_fx09(db: &mut Connection, now: i64) -> StoreResult<()> {
    if !db.is_autocommit() || now < 0 {
        return Err(StoreError::Guard("INVALID_STARTUP"));
    }
    db.pragma_update(None, "foreign_keys", true)?;
    db.busy_timeout(std::time::Duration::from_millis(1000))?;
    if db.query_row("PRAGMA foreign_keys", [], |r| r.get::<_, i64>(0))? != 1 {
        return Err(StoreError::Guard("FOREIGN_KEYS_DISABLED"));
    }
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    integrity(&tx)?;
    match version(&tx)? {
        0 => {
            if !schema(&tx)?.is_empty() {
                return Err(StoreError::Guard("UNKNOWN_SCHEMA"));
            }
            for i in 0..ACADEMIC_VERSION as usize {
                let source = sql(i)?;
                tx.execute_batch(&source)?;
                tx.execute("INSERT INTO schema_migration VALUES(?,?,?)",
                    params![(i+1) as i64, digest(&source), now])?;
                tx.pragma_update(None, "user_version", (i+1) as i64)?;
            }
        }
        ACADEMIC_VERSION => (),
        _ => return Err(StoreError::Guard("UNKNOWN_SCHEMA")),
    }
    verify_fx09(&tx)?;
    tx.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fx09_exact_v12_ledger_and_restart() {
        let mut db=Connection::open_in_memory().unwrap();
        prepare_fx09(&mut db,1).unwrap();
        assert_eq!(version(&db).unwrap(),12);
        verify_fx09(&db).unwrap();
        prepare_fx09(&mut db,2).unwrap();
        assert_eq!(db.query_row("SELECT count(*) FROM schema_migration",[],|r|r.get::<_,i64>(0)).unwrap(),12);
        assert!(crate::verify_current(&db).is_err());
    }
    #[test]
    fn fx09_refuses_prior_profiles_without_upgrade() {
        for n in [2usize,7,8,9,10,11] {
            let mut db=Connection::open_in_memory().unwrap();
            db.pragma_update(None,"foreign_keys",true).unwrap();
            for i in 0..n {
                let source=sql(i).unwrap();
                db.execute_batch(&source).unwrap();
                db.execute("INSERT INTO schema_migration VALUES(?,?,?)",params![(i+1) as i64,digest(&source),1]).unwrap();
                db.pragma_update(None,"user_version",(i+1) as i64).unwrap();
            }
            let before=schema(&db).unwrap();
            assert!(prepare_fx09(&mut db,2).is_err());
            assert_eq!(version(&db).unwrap(),n as i64);
            assert_eq!(schema(&db).unwrap(),before);
        }
    }
    #[test]
    fn fx09_rejects_ledger_and_schema_drift() {
        let mut db=Connection::open_in_memory().unwrap();
        prepare_fx09(&mut db,1).unwrap();
        db.execute_batch("UPDATE schema_migration SET checksum='invalid' WHERE version=12").unwrap();
        assert!(matches!(verify_fx09(&db),Err(StoreError::Guard("MIGRATION_LEDGER"))));
        db.execute("UPDATE schema_migration SET checksum=? WHERE version=12",[digest(&sql(11).unwrap())]).unwrap();
        db.execute_batch("CREATE TABLE unexpected(x)").unwrap();
        assert!(matches!(verify_fx09(&db),Err(StoreError::Guard("SCHEMA_DRIFT"))));
    }
    #[test]
    fn fx09_nonempty_unversioned_refused() {
        let mut db=Connection::open_in_memory().unwrap();
        db.execute_batch("CREATE TABLE unrelated(x)").unwrap();
        assert!(prepare_fx09(&mut db,1).is_err());
        assert_eq!(version(&db).unwrap(),0);
    }
}
