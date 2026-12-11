//! Trusted bounded FX-06 fixture, not a general academic command API.
//! Fixed synthetic IDs; no renderer-supplied SQL, paths, or arbitrary records.
use crate::{Connection, StoreError, StoreResult, TransactionBehavior, digest};
use rusqlite::{params, OptionalExtension};
use crate::academic_schema::verify_academic;

const W: &str = "p1-fixture";
const M: &str = "M1";
const RULE: &str = "reminder-M1";
const TRIGGER: i64 = 4070908800000;
const MAX_VERSION: i64 = 2147483647;
fn guard<T>(code: &'static str) -> StoreResult<T> { Err(StoreError::Guard(code)) }
fn occurrence() -> String {
    format!("occ-{}",digest(r#"["p1-fixture","reminder-M1","single"]"#))
}
fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len()<=96 && id.as_bytes()[0].is_ascii_alphanumeric()
        && id.bytes().all(|b| b.is_ascii_alphanumeric() || b==b'-' || b==b'_')
}
fn valid_digest(s: &str) -> bool {
    s.len()==64 && s.bytes().all(|b|b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
fn fk_on(db: &Connection) -> StoreResult<()> {
    if !db.is_autocommit() { return guard("ACTIVE_TRANSACTION"); }
    if db.query_row("PRAGMA foreign_keys", [], |r|r.get::<_,i64>(0))?!=1 {
        return guard("FOREIGN_KEYS_DISABLED");
    }
    Ok(())
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action { Archive, Restore, ReviewReminder }
impl Action {
    fn name(self)-> &'static str {
        match self { Self::Archive=>"ArchiveModule", Self::Restore=>"RestoreAcademicRecord",
            Self::ReviewReminder=>"ConfigureReminder" }
    }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct View {
    pub module_id: &'static str,
    pub workspace_version: i64,
    pub module_version: i64,
    pub archived: bool,
    pub active_work: i64,
    pub completed_history: i64,
    pub pending_reminders: i64,
    pub reminder_generation: i64,
    pub reminder_enabled: bool,
    pub review_digest: String,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AcademicReceipt { pub result_json:String }

pub(super) fn initialize(db: &mut Connection, now:i64)->StoreResult<()> {
    fk_on(db)?;
    if !(0..TRIGGER).contains(&now) { return guard("INVALID_CLOCK"); }
    let tx=db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if tx.query_row("SELECT count(*) FROM workspace",[],|r|r.get::<_,i64>(0))?!=0 {
        return guard("WORKSPACE_EXISTS");
    }
    tx.execute_batch(r#"
        INSERT INTO workspace VALUES('p1-fixture','Synthetic academic fixture','UTC',1);
        INSERT INTO programme VALUES('P1','p1-fixture','Computing',NULL,NULL,0,1);
        INSERT INTO academic_period VALUES('Year','p1-fixture','P1','Year',NULL,NULL,NULL,0,1);
        INSERT INTO module_instance VALUES('M1','p1-fixture','P1','CS101','Computing module',NULL,NULL,NULL,0,0,1);
        INSERT INTO module_period VALUES('M1','Year','P1','p1-fixture',1);
        INSERT INTO task VALUES('completed-M1','p1-fixture','M1',NULL,NULL,NULL,'Completed work',0,'NORMAL','COMPLETED','{"kind":"UNKNOWN","original":null}',0,2);
        INSERT INTO task VALUES('pending-M1','p1-fixture','M1',NULL,NULL,NULL,'Pending work',45,'NORMAL','OPEN','{"kind":"UNKNOWN","original":null}',0,1);
        INSERT INTO reminder_rule VALUES('reminder-M1','p1-fixture','TASK',NULL,'pending-M1',NULL,NULL,'{"kind":"FOLLOW_UP","triggerUtcMs":4070908800000,"zone":"UTC"}',1,1);
    "#)?;
    for (task,seq,kind,payload) in [
        ("completed-M1",1,"CREATE",r#"{"state":"OPEN"}"#),
        ("completed-M1",2,"COMPLETE",r#"{"state":"COMPLETED","priorRemainingMinutes":45}"#),
        ("pending-M1",1,"CREATE",r#"{"state":"OPEN"}"#)] {
        tx.execute("INSERT INTO task_event VALUES(?,?,?, ?,NULL,?,?)",params![task,seq,W,kind,now,payload])?;
    }
    tx.execute("INSERT INTO reminder_intent VALUES(?,1,?,?,'SCHEDULED',?,1,NULL)",params![occurrence(),W,RULE,TRIGGER])?;
    view(&tx)?;
    tx.commit()?;
    Ok(())
}

pub(super) fn view(db:&Connection)->StoreResult<View> {
    // Only the exact FX-06 fixture is admitted. Check fixed ancestry and every
    // relevant task/rule; extra work must never be silently skipped on archive.
    let counts:(i64,i64,i64,i64,i64,i64,i64)=db.query_row(
        "SELECT (SELECT count(*) FROM workspace),(SELECT count(*) FROM programme),
        (SELECT count(*) FROM academic_period),(SELECT count(*) FROM module_instance),
        (SELECT count(*) FROM module_period),(SELECT count(*) FROM task),
        (SELECT count(*) FROM reminder_rule)",[],
        |r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?,r.get(5)?,r.get(6)?)))?;
    if counts!=(1,1,1,1,1,2,1) {return guard("FIXTURE_SCOPE");}
    let (wv,pv,yv,mv,archived,pa,ya):(i64,i64,i64,i64,i64,i64,i64)=db.query_row(
        "SELECT w.version,p.version,y.version,m.version,m.archived,p.archived,y.archived
        FROM workspace w JOIN programme p ON p.workspace_id=w.id
        JOIN module_instance m ON m.programme_id=p.id AND m.workspace_id=w.id
        JOIN module_period mp ON mp.module_id=m.id AND mp.programme_id=p.id AND mp.workspace_id=w.id
        JOIN academic_period y ON y.id=mp.period_id AND y.programme_id=p.id AND y.workspace_id=w.id
        WHERE w.id=? AND w.zone='UTC' AND p.id='P1' AND m.id=? AND y.id='Year' AND mp.is_home=1",
        params![W,M],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?,r.get(5)?,r.get(6)?)))?;
    if pa!=0 || ya!=0 {return guard("INACTIVE_ANCESTOR");}
    let cv:i64=db.query_row("SELECT version FROM task WHERE id='completed-M1' AND workspace_id=? AND module_id=? AND state='COMPLETED' AND remaining_minutes=0",params![W,M],|r|r.get(0))?;
    let tv:i64=db.query_row("SELECT version FROM task WHERE id='pending-M1' AND workspace_id=? AND module_id=? AND state='OPEN' AND remaining_minutes=45",params![W,M],|r|r.get(0))?;
    let history:i64=db.query_row("SELECT count(*) FROM task_event WHERE workspace_id=? AND task_id='completed-M1' AND ((seq=1 AND kind='CREATE') OR (seq=2 AND kind='COMPLETE'))",[W],|r|r.get(0))?;
    let events:i64=db.query_row("SELECT count(*) FROM task_event",[],|r|r.get(0))?;
    let pending_event:i64=db.query_row("SELECT count(*) FROM task_event WHERE workspace_id=? AND task_id='pending-M1' AND seq=1 AND kind='CREATE'",[W],|r|r.get(0))?;
    if history!=2 || events!=3 || pending_event!=1 {return guard("FIXTURE_HISTORY");}
    let (rv,enabled):(i64,i64)=db.query_row("SELECT version,enabled FROM reminder_rule WHERE workspace_id=? AND id=? AND task_id='pending-M1' AND json_extract(policy_json,'$.kind')='FOLLOW_UP' AND json_extract(policy_json,'$.triggerUtcMs')=? AND json_extract(policy_json,'$.zone')='UTC'",params![W,RULE,TRIGGER],|r|Ok((r.get(0)?,r.get(1)?)))?;
    let (occ,generation,state,trigger,target):(String,i64,String,Option<i64>,i64)=db.query_row(
        "SELECT occurrence_id,generation,desired_state,trigger_utc_ms,target_version
        FROM reminder_intent WHERE workspace_id=? AND rule_id=? ORDER BY generation DESC LIMIT 1",
        params![W,RULE],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?)))?;
    verify_intent_history(db,tv)?;
    if occ!=occurrence() || generation!=rv || target!=tv
        || (enabled==1 && (state!="SCHEDULED" || trigger!=Some(TRIGGER) || archived!=0))
        || (enabled==0 && (state!="CANCELLED" || trigger.is_some())) {
        return guard("FIXTURE_REMINDER");
    }
    let review_digest=digest(&format!("FX06-v1|{W}|{M}|{wv}|{pv}|{yv}|{mv}|{archived}|{cv}|{tv}|{rv}|{enabled}|{generation}"));
    Ok(View {module_id:M,workspace_version:wv,module_version:mv,archived:archived==1,
        active_work:if archived==0 {1}else{0},completed_history:1,
        pending_reminders:if archived==0 && enabled==1 {1}else{0},
        reminder_generation:generation,reminder_enabled:enabled==1,review_digest})
}

// Ordinary intents must alternate and increment by one. A restore-only
// cancellation may skip generations or repeat cancellation, but must have
// the matching atomic receipt/event. Never rewrite prior intent rows.
fn verify_intent_history(db:&Connection,tv:i64)->StoreResult<()> {
    let mut stmt=db.prepare("SELECT occurrence_id,workspace_id,rule_id,generation,desired_state,trigger_utc_ms,target_version,native_ref FROM reminder_intent ORDER BY generation")?;
    let mut rows=stmt.query([])?;
    let mut prev=0i64;let mut prior=String::new();let mut restores=0i64;
    while let Some(row)=rows.next()? {
        let (o,w,r,g,st,t,v,n):(String,String,String,i64,String,Option<i64>,i64,Option<String>)=(row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?,row.get(4)?,row.get(5)?,row.get(6)?,row.get(7)?);
        if o!=occurrence()||w!=W||r!=RULE||g<=prev||v!=tv||n.is_some()||
            !((st=="SCHEDULED"&&t==Some(TRIGGER))||(st=="CANCELLED"&&t.is_none())){return guard("FIXTURE_REMINDER");}
        let proof:i64=db.query_row("SELECT count(*) FROM domain_event e JOIN operation_receipt r ON r.workspace_id=e.workspace_id AND r.command_id=e.command_id WHERE e.workspace_id=? AND e.event_kind='RestoreStoreReview' AND r.operation='RestoreStoreReview' AND e.entity_id=? AND e.version=? AND json_extract(e.payload_json,'$.previousGeneration')=? AND json_extract(e.payload_json,'$.desiredGeneration')=? AND json_extract(e.payload_json,'$.highWater')>=? AND json_extract(e.payload_json,'$.highWater')+1=? AND json_extract(r.result_json,'$.resultVersions.reminder-M1')=? AND json_extract(r.result_json,'$.commandId')=r.command_id",
            params![W,RULE,g,prev,g,prev,g,g],|r|r.get(0))?;
        if prev==0 {
            if g!=1||st!="SCHEDULED"||proof!=0{return guard("FIXTURE_REMINDER");}
        }else if proof==1&&st=="CANCELLED"{restores+=1;}
        else if proof!=0||g!=prev+1||st==prior{return guard("FIXTURE_REMINDER");}
        prev=g;prior=st;
    }
    let total:i64=db.query_row("SELECT count(*) FROM domain_event WHERE event_kind='RestoreStoreReview'",[],|r|r.get(0))?;
    let receipts:i64=db.query_row("SELECT count(*) FROM operation_receipt WHERE operation='RestoreStoreReview'",[],|r|r.get(0))?;
    if prev==0||total!=restores||receipts!=restores{return guard("FIXTURE_REMINDER");}Ok(())
}
pub(super) fn fence_restore(db:&mut Connection,command:&str,high:i64,now:i64)->StoreResult<i64>{
    fk_on(db)?;
    if !valid_id(command)||!command.starts_with("restore-")||high<0||now<0{return guard("INVALID_INPUT");}
    let tx=db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let before=view(&tx)?;
    let water=high.max(before.reminder_generation);
    if water>=MAX_VERSION||before.workspace_version>=MAX_VERSION{return guard("STALE_VERSION");}
    let next=water+1;
    changed(tx.execute("UPDATE reminder_rule SET enabled=0,version=? WHERE workspace_id=? AND id=? AND version=?",params![next,W,RULE,before.reminder_generation])?)?;
    tx.execute("INSERT INTO reminder_intent VALUES(?,?,?,?,'CANCELLED',NULL,(SELECT version FROM task WHERE workspace_id=? AND id='pending-M1'),NULL)",params![occurrence(),next,W,RULE,W])?;
    changed(tx.execute("UPDATE workspace SET version=version+1 WHERE id=? AND version=?",params![W,before.workspace_version])?)?;
    let payload:String=tx.query_row("SELECT json_object('previousGeneration',?,'highWater',?,'desiredGeneration',?)",params![before.reminder_generation,water,next],|r|r.get(0))?;
    let result:String=tx.query_row("SELECT json_object('commandId',?,'recordIds',json_array(?),'resultVersions',json_object(?,?,?,?),'warnings',json_array(),'pendingExternalOperations',json_array())",params![command,RULE,W,before.workspace_version+1,RULE,next],|r|r.get(0))?;
    tx.execute("INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)",params![W,command,"RestoreStoreReview",digest(&payload),result,now])?;
    tx.execute("INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?",params![W,command,"RestoreStoreReview",RULE,next,now,payload,W])?;
    let after=view(&tx)?;
    if after.reminder_enabled||after.reminder_generation!=next{return guard("ACTIVATION_REMINDER");}
    verify_academic(&tx)?;tx.commit()?;Ok(next)
}
fn changed(n:usize)->StoreResult<()> { if n==1 {Ok(())}else{guard("STALE_VERSION")} }

pub(super) fn execute(db:&mut Connection,id:&str,action:Action,review:&str,confirmed:bool,now:i64)->StoreResult<AcademicReceipt>{
    execute_inner(db,id,action,review,confirmed,now,false)
}
fn execute_inner(db:&mut Connection,id:&str,action:Action,review:&str,confirmed:bool,now:i64,fail_before_commit:bool)->StoreResult<AcademicReceipt>{
    fk_on(db)?;
    if !valid_id(id)||!valid_digest(review)||!confirmed||now<0 {return guard("INVALID_INPUT");}
    let operation=action.name();
    let request=digest(&format!("FX06-v1|{W}|{M}|{operation}|{review}|confirmed"));
    let tx=db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    // Same command ID + same reviewed request may replay even after subsequent
    // commands. Never mistake a prior receipt for the current view.
    let previous:Option<(String,String,String)>=tx.query_row(
        "SELECT operation,request_digest,result_json FROM operation_receipt WHERE workspace_id=? AND command_id=?",
        params![W,id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional()?;
    let before=view(&tx)?;
    if let Some((op,hash,result_json))=previous {
        if op!=operation || hash!=request {return guard("COMMAND_REUSE_MISMATCH");}
        tx.commit()?;return Ok(AcademicReceipt{result_json});
    }
    if before.review_digest!=review {return guard("STALE_REVIEW");}
    if before.workspace_version>=MAX_VERSION || before.module_version>=MAX_VERSION ||
        before.reminder_generation>=MAX_VERSION {return guard("STALE_VERSION");}
    match action {
        Action::Archive=>{
            if before.archived {return guard("CONFLICT");}
            if before.reminder_enabled {
                changed(tx.execute("UPDATE reminder_rule SET enabled=0,version=version+1 WHERE workspace_id=? AND id=? AND enabled=1 AND version=?",params![W,RULE,before.reminder_generation])?)?;
                tx.execute("INSERT INTO reminder_intent VALUES(?,?,?,?,'CANCELLED',NULL,(SELECT version FROM task WHERE workspace_id=? AND id='pending-M1'),NULL)",
                    params![occurrence(),before.reminder_generation+1,W,RULE,W])?;
            }
            changed(tx.execute("UPDATE module_instance SET archived=1,version=version+1 WHERE workspace_id=? AND id=? AND archived=0 AND version=?",params![W,M,before.module_version])?)?;
        }
        Action::Restore=>{
            if !before.archived || before.reminder_enabled {return guard("CONFLICT");}
            changed(tx.execute("UPDATE module_instance SET archived=0,version=version+1 WHERE workspace_id=? AND id=? AND archived=1 AND version=?",params![W,M,before.module_version])?)?;
        }
        Action::ReviewReminder=>{
            if before.archived || before.reminder_enabled || now>=TRIGGER {return guard("CONFLICT");}
            changed(tx.execute("UPDATE reminder_rule SET enabled=1,version=version+1 WHERE workspace_id=? AND id=? AND enabled=0 AND version=?",params![W,RULE,before.reminder_generation])?)?;
            tx.execute("INSERT INTO reminder_intent VALUES(?,?,?,?,'SCHEDULED',?,(SELECT version FROM task WHERE workspace_id=? AND id='pending-M1'),NULL)",
                params![occurrence(),before.reminder_generation+1,W,RULE,TRIGGER,W])?;
        }
    }
    changed(tx.execute("UPDATE workspace SET version=version+1 WHERE id=? AND version=?",params![W,before.workspace_version])?)?;
    let after=view(&tx)?;
    let (entity,entity_version)=if action==Action::ReviewReminder {(RULE,after.reminder_generation)}else{(M,after.module_version)};
    let mut result_json=tx.query_row(
        "SELECT json_object('commandId',?,'recordIds',json_array(?),'resultVersions',json_object(?,?,?,?),'warnings',json_array(),'pendingExternalOperations',json_array())",
        params![id,entity,W,after.workspace_version,entity,entity_version],|r|r.get::<_,String>(0))?;
    if action==Action::Archive && before.reminder_enabled {
        result_json=tx.query_row("SELECT json_set(?, '$.resultVersions.reminder-M1', ?)",
            params![result_json,after.reminder_generation],|r|r.get::<_,String>(0))?;
    }
    let payload=tx.query_row(
        "SELECT json_object('beforeReview',?,'afterReview',?,'archived',?,'desiredGeneration',?,'enabled',?)",
        params![before.review_digest,after.review_digest,after.archived as i64,after.reminder_generation,after.reminder_enabled as i64],|r|r.get::<_,String>(0))?;
    tx.execute("INSERT INTO operation_receipt VALUES(?,?,?,?,?,?)",params![W,id,operation,request,result_json,now])?;
    tx.execute("INSERT INTO domain_event SELECT ?,COALESCE(MAX(seq),0)+1,?,?,?,?,?,? FROM domain_event WHERE workspace_id=?",
        params![W,id,operation,entity,entity_version,now,payload,W])?;
    if fail_before_commit {return guard("TEST_ROLLBACK");}
    verify_academic(&tx)?;
    tx.commit()?;
    Ok(AcademicReceipt{result_json})
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ready()->Connection {
        let mut db=Connection::open_in_memory().unwrap();
        crate::academic_schema::prepare_academic(&mut db,1).unwrap();
        initialize(&mut db,1).unwrap();db
    }
    fn run(db:&mut Connection,id:&str,a:Action)->AcademicReceipt{
        let d=view(db).unwrap().review_digest;
        execute(db,id,a,&d,true,2).unwrap()
    }
    fn counts(db:&Connection)->(i64,i64){
        db.query_row("SELECT (SELECT count(*) FROM operation_receipt),(SELECT count(*) FROM domain_event)",[],|r|Ok((r.get(0)?,r.get(1)?))).unwrap()
    }
    #[test] fn restore_fence_preserves_history_and_requires_review(){
        let mut db=ready();run(&mut db,"archive",Action::Archive);
        assert_eq!(fence_restore(&mut db,"restore-one",9,3).unwrap(),10);
        let v=view(&db).unwrap();assert!(v.archived);assert_eq!(v.pending_reminders,0);
        assert_eq!(db.query_row("SELECT count(*) FROM reminder_intent",[],|r|r.get::<_,i64>(0)).unwrap(),3);
        run(&mut db,"restore",Action::Restore);run(&mut db,"review",Action::ReviewReminder);
        assert_eq!(view(&db).unwrap().reminder_generation,11);
        db.execute("UPDATE domain_event SET payload_json='{}' WHERE event_kind='RestoreStoreReview'",[]).unwrap();
        assert!(view(&db).is_err());
    }
    #[test] fn seed_has_completed_history_and_pending_work() {
        let db=ready();let v=view(&db).unwrap();
        assert_eq!((v.module_id,v.active_work,v.completed_history,v.pending_reminders,v.reminder_generation),(M,1,1,1,1));
        assert_eq!(counts(&db),(0,0));
    }
    #[test] fn archive_and_restore_require_separate_reminder_review() {
        let mut db=ready();let receipt=run(&mut db,"archive",Action::Archive);
        let version:i64=db.query_row("SELECT json_extract(?,'$.resultVersions.reminder-M1')",
            [receipt.result_json],|r|r.get(0)).unwrap();
        assert_eq!(version,2);
        let a=view(&db).unwrap();assert_eq!((a.archived,a.active_work,a.completed_history,a.pending_reminders,a.reminder_generation),(true,0,1,0,2));
        run(&mut db,"restore",Action::Restore);let b=view(&db).unwrap();
        assert_eq!((b.module_id,b.archived,b.active_work,b.pending_reminders,b.reminder_generation),(M,false,1,0,2));
        run(&mut db,"review",Action::ReviewReminder);let c=view(&db).unwrap();
        assert_eq!((c.module_version,c.pending_reminders,c.reminder_generation,c.completed_history),(3,1,3,1));
        assert_eq!(counts(&db),(3,3));
    }
    #[test] fn stale_review_and_confirmation_rejected() {
        let mut db=ready();let before=view(&db).unwrap();
        assert!(execute(&mut db,"unconfirmed",Action::Archive,&before.review_digest,false,2).is_err());
        run(&mut db,"archive",Action::Archive);
        assert!(matches!(execute(&mut db,"stale",Action::Restore,&before.review_digest,true,2),Err(StoreError::Guard("STALE_REVIEW"))));
        assert_eq!(counts(&db),(1,1));
    }
    #[test] fn exact_replay_does_not_overwrite_later_state() {
        let mut db=ready();let before=view(&db).unwrap();
        let first=execute(&mut db,"one",Action::Archive,&before.review_digest,true,2).unwrap();
        run(&mut db,"two",Action::Restore);let after=view(&db).unwrap();
        assert_eq!(execute(&mut db,"one",Action::Archive,&before.review_digest,true,3).unwrap(),first);
        assert_eq!(view(&db).unwrap(),after);assert_eq!(counts(&db),(2,2));
        assert!(matches!(execute(&mut db,"one",Action::Restore,&before.review_digest,true,3),Err(StoreError::Guard("COMMAND_REUSE_MISMATCH"))));
    }
    #[test] fn rollback_preserves_all_state_and_intent() {
        let mut db=ready();let before=view(&db).unwrap();
        assert!(matches!(execute_inner(&mut db,"fail",Action::Archive,&before.review_digest,true,2,true),Err(StoreError::Guard("TEST_ROLLBACK"))));
        assert_eq!(view(&db).unwrap(),before);assert_eq!(counts(&db),(0,0));
        assert_eq!(db.query_row("SELECT count(*) FROM reminder_intent",[],|r|r.get::<_,i64>(0)).unwrap(),1);
    }
    #[test] fn archived_and_expired_review_refused() {
        let mut db=ready();run(&mut db,"a",Action::Archive);let v=view(&db).unwrap();
        assert!(execute(&mut db,"b",Action::ReviewReminder,&v.review_digest,true,2).is_err());
        run(&mut db,"c",Action::Restore);let v=view(&db).unwrap();
        assert!(execute(&mut db,"d",Action::ReviewReminder,&v.review_digest,true,TRIGGER).is_err());
        assert_eq!(counts(&db),(2,2));
    }
    #[test] fn unexpected_work_refused_not_silently_skipped() {
        let mut db=ready();let v=view(&db).unwrap();
        db.execute("INSERT INTO task SELECT 'extra',workspace_id,module_id,assessment_id,objective_id,parent_id,title,remaining_minutes,priority,state,target_json,splittable,version FROM task WHERE id='pending-M1'",[]).unwrap();
        assert!(matches!(execute(&mut db,"one",Action::Archive,&v.review_digest,true,2),Err(StoreError::Guard("FIXTURE_SCOPE"))));
        assert_eq!(counts(&db),(0,0));
    }
    #[test] fn inactive_ancestor_and_damaged_history_refused() {
        let db=ready();db.execute("UPDATE programme SET archived=1",[]).unwrap();
        assert!(matches!(view(&db),Err(StoreError::Guard("INACTIVE_ANCESTOR"))));
        db.execute("UPDATE programme SET archived=0",[]).unwrap();
        db.execute("DELETE FROM task_event WHERE task_id='completed-M1' AND seq=2",[]).unwrap();
        assert!(matches!(view(&db),Err(StoreError::Guard("FIXTURE_HISTORY"))));
    }
}
