//! Bounded P1 native schema candidate. Stage into a distinct copy of the
//! accepted P0 store as src/academic_schema.rs; do not change P0 in place.
//! Connection ownership, private path, token and sidecar guards are mandatory
//! at the caller. Never expose this trusted adapter to the renderer.
use crate::{Connection, StoreError, StoreResult, TransactionBehavior, digest, integrity, schema, version, migration};
use rusqlite::params;

pub const ACADEMIC_VERSION: i64 = 7;
const EXTRA: [&str; 5] = [
    include_str!("../migrations/003.sql"),
    include_str!("../migrations/004.sql"),
    include_str!("../migrations/005.sql"),
    include_str!("../migrations/006.sql"),
    include_str!("../migrations/007.sql"),
];

fn sql(i: usize) -> StoreResult<String> {
    if i < 2 { return migration(i); }
    EXTRA.get(i-2).map(|s| s.replace("\r\n", "\n"))
        .ok_or(StoreError::Guard("UNKNOWN_SCHEMA"))
}

pub(super) fn verify_academic(db: &Connection) -> StoreResult<()> {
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

// Fresh synthetic databases only. Existing v1-v6, unknown future versions,
// unversioned nonempty stores and schema drift fail closed. No automatic
// production migration or downgrade path is introduced by this module.
pub(super) fn prepare_academic(db: &mut Connection, now: i64) -> StoreResult<()> {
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
    verify_academic(&tx)?;
    tx.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn p1_exact_schema_and_ledger_reopen() {
        let mut db=Connection::open_in_memory().unwrap();
        prepare_academic(&mut db,1).unwrap();
        assert_eq!(version(&db).unwrap(),7);
        prepare_academic(&mut db,2).unwrap();
        let n:i64=db.query_row("SELECT count(*) FROM schema_migration",[],|r|r.get(0)).unwrap();
        assert_eq!(n,7);
        assert!(crate::verify_current(&db).is_err());
    }
    #[test]
    fn p1_refuses_p0_without_upgrade() {
        let mut db=Connection::open_in_memory().unwrap();
        crate::prepare_schema(&mut db,1).unwrap();
        assert!(prepare_academic(&mut db,2).is_err());
        assert_eq!(version(&db).unwrap(),2);
        crate::verify_current(&db).unwrap();
    }
    #[test]
    fn p1_refuses_schema_and_ledger_drift() {
        let mut db=Connection::open_in_memory().unwrap();
        prepare_academic(&mut db,1).unwrap();
        db.execute_batch("UPDATE schema_migration SET checksum='invalid' WHERE version=7").unwrap();
        assert!(matches!(verify_academic(&db),Err(StoreError::Guard("MIGRATION_LEDGER"))));
        db.execute("UPDATE schema_migration SET checksum=? WHERE version=7",[digest(&sql(6).unwrap())]).unwrap();
        db.execute_batch("CREATE TABLE unexpected(x)").unwrap();
        assert!(matches!(verify_academic(&db),Err(StoreError::Guard("SCHEMA_DRIFT"))));
    }
}
