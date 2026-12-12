//! Read-only fixed UTC FX-09 target projection; not a general native calendar.
//! Date-only and unknown are the adopted fixture types. Other precision is
//! deliberately refused, never assigned a fabricated instant or overdue date.
use crate::{Connection,StoreError,StoreResult};
pub const FIXTURE_DAY:&str="2027-02-02";
pub const FIXTURE_ZONE:&str="UTC";
pub const BUCKETS:[&str;4]=["OVERDUE","TODAY","UPCOMING","FOLLOW_UP"];
fn guard<T>(code:&'static str)->StoreResult<T>{Err(StoreError::Guard(code))}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Row {
    pub kind:String,pub id:String,pub title:String,pub due_label:String,
    pub personal_label:Option<String>,pub submission:Option<String>,
    pub priority:String,pub remaining_minutes:Option<i64>,pub bucket:String,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Overview {pub rows:Vec<Row>,pub counts:[usize;4],pub completed_history:i64}
fn scope(db:&Connection)->StoreResult<()> {
    // Only the private synthetic workspace and fixed fixture record identities.
    let invalid:i64=db.query_row(r#"
        SELECT
        (SELECT count(*) FROM workspace WHERE id='p2-fx09' AND zone='UTC')!=1 OR
        (SELECT count(*) FROM workspace)!=1 OR
        (SELECT count(*) FROM programme WHERE id='P2' AND workspace_id='p2-fx09' AND archived=0)!=1 OR
        (SELECT count(*) FROM programme)!=1 OR
        (SELECT count(*) FROM academic_period WHERE id='Year' AND programme_id='P2' AND workspace_id='p2-fx09' AND archived=0)!=1 OR
        (SELECT count(*) FROM academic_period)!=1 OR
        (SELECT count(*) FROM module_instance WHERE id='M2' AND programme_id='P2' AND workspace_id='p2-fx09' AND archived=0)!=1 OR
        (SELECT count(*) FROM module_instance)!=1 OR
        (SELECT count(*) FROM module_period WHERE module_id='M2' AND period_id='Year' AND programme_id='P2' AND workspace_id='p2-fx09' AND is_home=1)!=1 OR
        (SELECT count(*) FROM module_period)!=1 OR
        (SELECT count(*) FROM task)!=6 OR
        (SELECT count(*) FROM task WHERE workspace_id='p2-fx09' AND module_id='M2' AND parent_id IS NULL AND objective_id IS NULL AND
          ((id='done' AND assessment_id='A1') OR (id IN ('past','today','future','later','unknown') AND assessment_id IS NULL)))!=6 OR
        (SELECT count(*) FROM assessment)!=1 OR
        (SELECT count(*) FROM assessment WHERE id='A1' AND module_id='M2' AND workspace_id='p2-fx09')!=1 OR
        (SELECT count(*) FROM assessment_revision WHERE assessment_id='A1' AND workspace_id='p2-fx09')<1 OR
        (SELECT count(*) FROM assessment_status_event WHERE assessment_id='A1' AND workspace_id='p2-fx09')<1 OR
        (SELECT count(*) FROM reminder_rule)!=0 OR
        (SELECT count(*) FROM reminder_intent)!=0 OR
        (SELECT count(*) FROM document_blob)!=0 OR
        (SELECT count(*) FROM academic_source)!=0 OR
        (SELECT count(*) FROM custody_operation)!=0 OR
        (SELECT count(*) FROM task_dependency)!=0
    "#,[],|r|r.get(0))?;
    if invalid!=0{return guard("FIXTURE_SCOPE");}
    Ok(())
}
fn label(db:&Connection,precision:&str,date:Option<&str>)->StoreResult<String>{
    match (precision,date) {
        ("UNKNOWN",None)=>Ok("Unknown".into()),
        ("DATE_ONLY",Some(d))=>{
            if d.len()!=10||d.starts_with("0000")||!d.bytes().enumerate().all(|(i,b)|if i==4||i==7{b==b'-'}else{b.is_ascii_digit()}) {
                return guard("INVALID_FIXTURE_DATE");
            }
            let normalized:Option<String>=db.query_row("SELECT date(?1,'+0 days')",[d],|r|r.get(0))?;
            if normalized.as_deref()!=Some(d){return guard("INVALID_FIXTURE_DATE");}
            Ok(format!("{d} (date only)"))
        }
        _=>guard("UNSUPPORTED_FIXTURE_PRECISION"),
    }
}
pub(super) fn read_fx09(db:&Connection)->StoreResult<Overview>{
    scope(db)?;
    let completed_history:i64=db.query_row("SELECT count(*) FROM task_event e JOIN task t ON t.id=e.task_id AND t.workspace_id=e.workspace_id WHERE e.workspace_id='p2-fx09' AND t.state='COMPLETED' AND e.kind='COMPLETE'",[],|r|r.get(0))?;
    let mut statement=db.prepare(include_str!("fx09_overview.sql"))?;
    let mut cursor=statement.query([FIXTURE_DAY])?;
    let mut rows=Vec::new();let mut counts=[0usize;4];
    while let Some(r)=cursor.next()?{
        if rows.len()>=7{return guard("FIXTURE_SCOPE");}
        let precision:String=r.get(3)?;let due_date:Option<String>=r.get(4)?;
        let due_label=label(db,&precision,due_date.as_deref())?;
        let personal_precision:Option<String>=r.get(5)?;let personal_date:Option<String>=r.get(6)?;
        let personal_label=match personal_precision {Some(p)=>Some(label(db,&p,personal_date.as_deref())?),None if personal_date.is_none()=>None,_=>return guard("INVALID_FIXTURE_DATE")};
        let bucket:String=r.get(10)?;
        let index=BUCKETS.iter().position(|b|*b==bucket.as_str()).ok_or(StoreError::Guard("INVALID_BUCKET"))?;
        let kind:String=r.get(0)?;let submission:Option<String>=r.get(7)?;let remaining_minutes:Option<i64>=r.get(9)?;
        if !(kind=="TASK"&&submission.is_none()&&remaining_minutes.is_some()&&personal_label.is_none()||
             kind=="ASSESSMENT"&&submission.as_deref()==Some("PENDING")&&remaining_minutes.is_none()){
            return guard("INVALID_FIXTURE_RECORD");
        }
        counts[index]+=1;
        rows.push(Row{kind,id:r.get(1)?,title:r.get(2)?,due_label,personal_label,submission,priority:r.get(8)?,remaining_minutes,bucket});
    }
    Ok(Overview{rows,counts,completed_history})
}
#[cfg(test)]
mod tests {
    use super::*;
    fn fixture()->Connection{
        let mut db=Connection::open_in_memory().unwrap();
        crate::fx09_schema::prepare_fx09(&mut db,crate::fx09_fixture::FIXTURE_NOW).unwrap();
        crate::fx09_fixture::seed_fx09(&mut db).unwrap();db
    }
    #[test] fn fx09_project_order_and_labels(){
        let db=fixture();let v=read_fx09(&db).unwrap();
        assert_eq!(v.counts,[1,1,2,2]);
        assert_eq!(v.rows.iter().map(|r|r.id.as_str()).collect::<Vec<_>>(),vec!["past","today","future","later","A1","unknown"]);
        assert_eq!(v.rows[0].due_label,"2027-02-01 (date only)");
        assert_eq!(v.rows[1].due_label,"2027-02-02 (date only)");
        assert_eq!(v.rows[4].due_label,"Unknown");
        assert_eq!(v.rows[4].bucket,"FOLLOW_UP");
        assert_eq!(v.rows[4].personal_label.as_deref(),Some("2027-02-01 (date only)"));
        assert_eq!(v.rows[4].submission.as_deref(),Some("PENDING"));
        assert_eq!(v.completed_history,1);
    }
    #[test] fn fx09_read_is_derived_and_no_mutation(){
        let db=fixture();let before=db.total_changes();
        let v=read_fx09(&db).unwrap();assert_eq!(read_fx09(&db).unwrap(),v);assert_eq!(db.total_changes(),before);
        // In-memory test only: prove the projection uses persisted data, not canned results.
        db.execute("UPDATE task SET target_json=? WHERE id='future'",[r#"{"kind":"DATE_ONLY","date":"2027-02-02","original":null}"#]).unwrap();
        assert_eq!(read_fx09(&db).unwrap().counts,[1,2,1,2]);
        db.execute("UPDATE task SET state='COMPLETED',remaining_minutes=0 WHERE id='past'",[]).unwrap();
        assert_eq!(read_fx09(&db).unwrap().counts,[0,2,1,2]);
        db.execute("INSERT INTO assessment_status_event VALUES('A1',2,'p2-fx09','SUBMITTED',1801562400000,NULL,'M2')",[]).unwrap();
        assert_eq!(read_fx09(&db).unwrap().counts,[0,2,1,1]);
    }
    #[test] fn fx09_bad_precision_and_impossible_date_fail_closed(){
        let db=fixture();
        db.execute("UPDATE task SET target_json=? WHERE id='past'",[r#"{"kind":"DATE_ONLY","date":"2027-02-30","original":null}"#]).unwrap();
        assert!(matches!(read_fx09(&db),Err(StoreError::Guard("INVALID_FIXTURE_DATE"))));
        db.execute("UPDATE task SET target_json=? WHERE id='past'",[r#"{"kind":"INSTANT","utcMs":1801562400000,"original":null}"#]).unwrap();
        assert!(matches!(read_fx09(&db),Err(StoreError::Guard("UNSUPPORTED_FIXTURE_PRECISION"))));
    }
    #[test] fn fx09_scope_refuses_extra_workspace(){
        let db=fixture();db.execute("INSERT INTO workspace VALUES('other','Synthetic other','UTC',1)",[]).unwrap();
        assert!(matches!(read_fx09(&db),Err(StoreError::Guard("FIXTURE_SCOPE"))));
    }
}
