//! Trusted P0 synthetic transaction fixture, not an adopted renderer operation.
//! No arbitrary SQL, file paths or real workspace mutations accepted here.
use super::{Connection, StoreError, StoreResult, TransactionBehavior, digest, params};
#[cfg(test)]
use super::prepare_schema;

const WORKSPACE: &str = "p0-fixture";
const OP: &str = "SyntheticRenameWorkspace";
const MAX_VERSION: i64 = 2147483647;

#[derive(Debug, PartialEq, Eq)]
pub struct Receipt {
    pub result_json: String,
    pub version: i64,
}
fn guard<T>(code: &'static str) -> StoreResult<T> { Err(StoreError::Guard(code)) }
fn valid_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 96 && s.as_bytes()[0].is_ascii_alphanumeric()
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}
fn valid_name(s: &str) -> bool {
    !s.trim().is_empty() && s.len() <= 200
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b,b' '|b'_'|b'-'))
}
fn result_json(id: &str, v: i64) -> String {
    format!(r#"{{"commandId":"{id}","recordIds":["{WORKSPACE}"],"resultVersions":{{"{WORKSPACE}":{v}}},"warnings":[],"pendingExternalOperations":[]}}"#)
}
fn request_digest(name: &str, expected: i64) -> String {
    // Internal fixture only: ASCII restricted inputs, keys in canonical order.
    digest(&format!(r#"{{"contractVersion":1,"expectedVersions":{{"{WORKSPACE}":{expected}}},"operation":"{OP}","payload":{{"name":"{name}"}},"workspaceId":"{WORKSPACE}"}}"#))
}
fn fk_on(db: &Connection) -> StoreResult<()> {
    if !db.is_autocommit() { return guard("ACTIVE_TRANSACTION"); }
    let fk: i64 = db.query_row("PRAGMA foreign_keys", [], |r| r.get(0))?;
    if fk != 1 { return guard("FOREIGN_KEYS_DISABLED"); }
    Ok(())
}
/// Synthetic startup only, refuses a store that already has any workspace.
pub fn initialize_fixture(db: &mut Connection) -> StoreResult<()> {
    fk_on(db)?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let count: i64 = tx.query_row("SELECT count(*) FROM workspace", [], |r| r.get(0))?;
    if count != 0 { return guard("WORKSPACE_EXISTS"); }
    tx.execute("INSERT INTO workspace VALUES(?,'Synthetic fixture','UTC',1)",[WORKSPACE])?;
    tx.commit()?;
    Ok(())
}
/// Synthetic core-only transaction; fixed workspace, no renderer exposure.
pub fn rename_fixture(db: &mut Connection, id: &str, expected: i64, name: &str, now: i64) -> StoreResult<Receipt> {
    rename_inner(db,id,expected,name,now,0)
}
fn rename_inner(db: &mut Connection, id: &str, expected: i64, name: &str, now: i64, fail_after: u8) -> StoreResult<Receipt> {
    fk_on(db)?;
    if !valid_id(id) || !valid_name(name) || !(1..MAX_VERSION).contains(&expected) || now < 0 {
        return guard("INVALID_INPUT");
    }
    let digest = request_digest(name, expected);
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let fixture_count: i64 = tx.query_row("SELECT count(*) FROM workspace WHERE id=? AND zone='UTC'",[WORKSPACE],|r|r.get(0))?;
    let all_count: i64 = tx.query_row("SELECT count(*) FROM workspace",[],|r|r.get(0))?;
    if fixture_count != 1 || all_count != 1 { return guard("UNKNOWN_WORKSPACE"); }
    let prior = {
        let mut stmt = tx.prepare("SELECT operation,request_digest,result_json FROM operation_receipt WHERE workspace_id=? AND command_id=?")?;
        let mut rows = stmt.query(params![WORKSPACE,id])?;
        match rows.next()? {
            Some(r) => Some((r.get::<_,String>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?)),
            None => None,
        }
    };
    if let Some((op,d,stored)) = prior {
        if op != OP || d != digest { return guard("IDEMPOTENCY_MISMATCH"); }
        let v = expected+1;
        if stored != result_json(id,v) { return guard("INVALID_RECEIPT"); }
        // A receipt cannot stand alone: the matching historical event must exist.
        let events: i64 = tx.query_row("SELECT count(*) FROM domain_event WHERE workspace_id=? AND command_id=? AND event_kind='SyntheticWorkspaceRenamed' AND entity_id=? AND version=? AND payload_json=?",params![WORKSPACE,id,WORKSPACE,v,format!(r#"{{"name":"{name}"}}"#)],|r|r.get(0))?;
        if events != 1 { return guard("INVALID_RECEIPT_EVENT"); }
        tx.commit()?;
        return Ok(Receipt{result_json:stored,version:v});
    }
    if tx.execute("UPDATE workspace SET name=?,version=version+1 WHERE id=? AND version=?",params![name,WORKSPACE,expected])? != 1 {
        return guard("STALE_VERSION");
    }
    if fail_after == 1 { return guard("INJECTED_ROLLBACK"); }
    let v = expected+1;
    let result = result_json(id,v);
    tx.execute("INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)",params![WORKSPACE,id,OP,digest,result,now])?;
    if fail_after == 2 { return guard("INJECTED_ROLLBACK"); }
    let payload = format!(r#"{{"name":"{name}"}}"#);
    tx.execute("INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?",params![WORKSPACE,id,"SyntheticWorkspaceRenamed",WORKSPACE,v,now,payload,WORKSPACE])?;
    if fail_after == 3 { return guard("INJECTED_ROLLBACK"); }
    // Test child only: exit without running Rust destructors.
    #[cfg(test)]
    if fail_after == 4 { std::process::exit(73); }
    tx.commit()?;
    #[cfg(test)]
    if fail_after == 5 { std::process::exit(74); }
    Ok(Receipt{result_json:result,version:v})
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ready() -> Connection {
        let mut db = Connection::open_in_memory().unwrap();
        prepare_schema(&mut db,0).unwrap();
        initialize_fixture(&mut db).unwrap();
        db
    }
    fn counts(db: &Connection) -> (i64,i64,i64) {
        db.query_row("SELECT version,(SELECT count(*) FROM operation_receipt),(SELECT count(*) FROM domain_event) FROM workspace WHERE id='p0-fixture'",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap()
    }
    #[test] fn atomic_write() {
        let mut db=ready();
        let r=rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        assert_eq!(r.version,2);
        assert_eq!(r.result_json,result_json("one",2));
        assert_eq!(counts(&db),(2,1,1));
        assert_eq!(db.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),"Next");
    }
    #[test] fn historical_replay_before_stale() {
        let mut db=ready();
        let first=rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        rename_fixture(&mut db,"two",2,"Later",2).unwrap();
        assert_eq!(rename_fixture(&mut db,"one",1,"Next",3).unwrap(),first);
        assert_eq!(counts(&db),(3,2,2));
    }
    #[test] fn changed_request_rejected() {
        let mut db=ready();
        rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        assert!(matches!(rename_fixture(&mut db,"one",1,"Other",2),Err(StoreError::Guard("IDEMPOTENCY_MISMATCH"))));
        assert_eq!(counts(&db),(2,1,1));
    }
    #[test] fn stale_write_rejected() {
        let mut db=ready();
        rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        assert!(matches!(rename_fixture(&mut db,"two",1,"Other",2),Err(StoreError::Guard("STALE_VERSION"))));
        assert_eq!(counts(&db),(2,1,1));
    }
    #[test] fn invalid_input_and_scope() {
        let mut db=ready();
        assert!(matches!(rename_fixture(&mut db,"bad/id",1,"Next",1),Err(StoreError::Guard("INVALID_INPUT"))));
        assert!(matches!(rename_fixture(&mut db,"one",1,"bad\"name",1),Err(StoreError::Guard("INVALID_INPUT"))));
        assert!(matches!(rename_fixture(&mut db,"one",MAX_VERSION,"Next",1),Err(StoreError::Guard("INVALID_INPUT"))));
        assert_eq!(counts(&db),(1,0,0));
        db.execute("INSERT INTO workspace VALUES('other','Other','UTC',1)",[]).unwrap();
        assert!(matches!(rename_fixture(&mut db,"one",1,"Next",1),Err(StoreError::Guard("UNKNOWN_WORKSPACE"))));
    }
    #[test] fn rollback_each_write_and_retry() {
        let mut db=ready();
        for point in 1..=3 {
            assert!(matches!(rename_inner(&mut db,"one",1,"Next",1,point),Err(StoreError::Guard("INJECTED_ROLLBACK"))));
            assert_eq!(counts(&db),(1,0,0));
        }
        rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        assert_eq!(counts(&db),(2,1,1));
    }
    #[test] fn corrupt_receipt_rejected() {
        let mut db=ready();
        rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        db.execute("UPDATE operation_receipt SET result_json='{}'",[]).unwrap();
        assert!(matches!(rename_fixture(&mut db,"one",1,"Next",2),Err(StoreError::Guard("INVALID_RECEIPT"))));
    }
    #[test] fn missing_event_rejected() {
        let mut db=ready();
        rename_fixture(&mut db,"one",1,"Next",1).unwrap();
        db.execute("DELETE FROM domain_event",[]).unwrap();
        assert!(matches!(rename_fixture(&mut db,"one",1,"Next",2),Err(StoreError::Guard("INVALID_RECEIPT_EVENT"))));
    }
    fn crash_connection(path: &std::path::Path) -> Connection {
        let mut db=Connection::open_with_flags(path,rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE).unwrap();
        prepare_schema(&mut db,0).unwrap();
        assert_eq!(db.query_row("PRAGMA journal_mode=WAL",[],|r|r.get::<_,String>(0)).unwrap(),"wal");
        db.pragma_update(None,"synchronous","FULL").unwrap();
        assert_eq!(db.query_row("PRAGMA synchronous",[],|r|r.get::<_,i64>(0)).unwrap(),2);
        db
    }
    fn abrupt_case(point:u8, test_name:&str) {
        use std::{path::PathBuf,process::{Command,Stdio},time::{Duration,Instant}};
        let base=PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner"));
        assert!(base.is_absolute() && base.is_dir());
        let root=base.join(format!("abrupt-{point}"));
        let path=root.join("crash.sqlite");
        if let Some(mode)=std::env::var_os("ACADEMIQ_CRASH_CHILD") {
            assert_eq!(mode.to_str(),Some(if point==4 {"before"} else {"after"}));
            let mut db=crash_connection(&path);
            assert_eq!(counts(&db),(1,0,0));
            let _=rename_inner(&mut db,"crash-one",1,"Crash verified",1,point);
            panic!("abrupt exit point not reached");
        }
        std::fs::create_dir(&root).unwrap();
        std::fs::OpenOptions::new().write(true).create_new(true).open(&path).unwrap();
        {
            let mut db=crash_connection(&path);
            initialize_fixture(&mut db).unwrap();
        }
        let log=std::fs::OpenOptions::new().write(true).create_new(true).open(root.join("child.log")).unwrap();
        let err=log.try_clone().unwrap();
        let mut child=Command::new(std::env::current_exe().unwrap())
            .args(["--exact",test_name,"--nocapture"])
            .env("ACADEMIQ_CRASH_CHILD",if point==4 {"before"} else {"after"})
            .stdin(Stdio::null()).stdout(Stdio::from(log)).stderr(Stdio::from(err))
            .spawn().unwrap();
        let start=Instant::now();
        let status=loop {
            match child.try_wait() {
                Ok(Some(status))=>break status,
                Ok(None) if start.elapsed()<Duration::from_secs(30)=>std::thread::sleep(Duration::from_millis(25)),
                _=>{
                    let _=child.kill();
                    let _=child.wait();
                    panic!("test child did not finish within deadline");
                }
            }
        };
        assert_eq!(status.code(),Some(if point==4 {73} else {74}));
        let mut db=crash_connection(&path);
        let prior=if point==4 {(1,0,0)} else {(2,1,1)};
        assert_eq!(counts(&db),prior);
        let expected_name=if point==4 {"Synthetic fixture"} else {"Crash verified"};
        assert_eq!(db.query_row("SELECT name FROM workspace",[],|r|r.get::<_,String>(0)).unwrap(),expected_name);
        let a=rename_fixture(&mut db,"crash-one",1,"Crash verified",1).unwrap();
        let b=rename_fixture(&mut db,"crash-one",1,"Crash verified",2).unwrap();
        assert_eq!(a,b);
        assert_eq!(counts(&db),(2,1,1));
        drop(db);
        let db=crash_connection(&path);
        assert_eq!(counts(&db),(2,1,1));
        println!("ABRUPT_EXIT_VERIFIED point={point} child_code={} prior={prior:?}",status.code().unwrap());
    }
    #[test] fn abrupt_before_commit() { abrupt_case(4,"transaction::tests::abrupt_before_commit"); }
    #[test] fn abrupt_after_commit() { abrupt_case(5,"transaction::tests::abrupt_after_commit"); }
    #[test] fn disk_reopen_and_replay() {
        let root=std::path::PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner"));
        assert!(root.is_absolute() && root.is_dir());
        let path=root.join("transaction.sqlite");
        std::fs::OpenOptions::new().write(true).create_new(true).open(&path).unwrap();
        let first;
        {
            let mut db=Connection::open(&path).unwrap();
            prepare_schema(&mut db,0).unwrap();
            assert_eq!(db.query_row("PRAGMA journal_mode=WAL",[],|r|r.get::<_,String>(0)).unwrap(),"wal");
            db.pragma_update(None,"synchronous","FULL").unwrap();
            assert_eq!(db.query_row("PRAGMA synchronous",[],|r|r.get::<_,i64>(0)).unwrap(),2);
            initialize_fixture(&mut db).unwrap();
            first=rename_fixture(&mut db,"one",1,"Next",1).unwrap();
            assert!(rename_inner(&mut db,"two",2,"Other",2,3).is_err());
        }
        {
            let mut db=Connection::open(&path).unwrap();
            prepare_schema(&mut db,2).unwrap();
            assert_eq!(counts(&db),(2,1,1));
            assert_eq!(rename_fixture(&mut db,"one",1,"Next",3).unwrap(),first);
            assert_eq!(counts(&db),(2,1,1));
        }
    }
}
