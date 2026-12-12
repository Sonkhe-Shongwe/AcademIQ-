//! Trusted fixed FX-09 seed, not a general mutation API or renderer command.
use crate::{Connection, StoreError, StoreResult, TransactionBehavior, integrity};
use crate::fx09_schema::verify_fx09;
pub(super) const FIXTURE_NOW:i64=1801562400000;
pub(super) fn seed_fx09(db:&mut Connection)->StoreResult<()> {
    verify_fx09(db)?;
    if !db.is_autocommit()||db.query_row("PRAGMA foreign_keys",[],|r|r.get::<_,i64>(0))?!=1 {
        return Err(StoreError::Guard("INVALID_STARTUP"));
    }
    let tx=db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if tx.query_row("SELECT count(*) FROM workspace",[],|r|r.get::<_,i64>(0))?!=0 {
        return Err(StoreError::Guard("WORKSPACE_EXISTS"));
    }
    tx.execute_batch(include_str!("fx09_fixture.sql"))?;
    integrity(&tx)?;
    tx.commit()?;
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fx09_seed_rows_and_independent_status() {
        let mut db=Connection::open_in_memory().unwrap();
        crate::fx09_schema::prepare_fx09(&mut db,FIXTURE_NOW).unwrap();
        seed_fx09(&mut db).unwrap();
        assert_eq!(db.query_row("SELECT count(*) FROM task WHERE state='OPEN'",[],|r|r.get::<_,i64>(0)).unwrap(),5);
        assert_eq!(db.query_row("SELECT count(*) FROM task WHERE state='COMPLETED' AND assessment_id='A1'",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        assert_eq!(db.query_row("SELECT state FROM assessment_status_event WHERE assessment_id='A1'",[],|r|r.get::<_,String>(0)).unwrap(),"PENDING");
        assert_eq!(db.query_row("SELECT count(*) FROM task_event",[],|r|r.get::<_,i64>(0)).unwrap(),7);
        assert!(seed_fx09(&mut db).is_err());
        integrity(&db).unwrap();
    }
}
