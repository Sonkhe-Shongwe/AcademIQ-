//! Bounded ANE Windows journal custody candidate. No renderer, presenter or OS effects.
//! Reuse existing protected ACL/handle boundary; no token mutation or elevation.
//! This is a trusted-core storage seam, not a production host or target proof.
use super::*;
use crate::{integrity, schema};
use rusqlite::{Transaction, TransactionBehavior, params};

const SCHEMA: &str = include_str!("ane_journal_schema.sql");
const RECOVER: &str = "UPDATE attempt SET state='UNKNOWN' WHERE state IN ('ISSUED','PRESENTED'); UPDATE settlement SET outcome='UNKNOWN' WHERE outcome='PENDING'";

pub(super) fn ordinary_owner() -> StoreResult<()> {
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


 // Typed journal contract for trusted host use. No arbitrary SQL crosses the boundary.
 use rusqlite::OptionalExtension;
 #[derive(Clone, Debug, PartialEq, Eq)]
 pub(crate) struct AneTicket { pub occurrence:String, pub generation:i64, pub epoch:i64, pub trigger:i64 }
 #[derive(Debug, PartialEq, Eq)]
 pub(crate) struct AneAttempt { pub ticket:AneTicket, pub state:String }
 #[derive(Clone, Debug, PartialEq, Eq)]
 pub(crate) struct AneSettlement { pub request:String, pub workspace:String, pub ticket:AneTicket, pub kind:String }
 #[derive(Debug, PartialEq, Eq)]
 pub(crate) struct AneSettlementRow { pub settlement:AneSettlement, pub review:Option<String>, pub outcome:String }

 fn validate_ticket(t:&AneTicket)->StoreResult<()> {
     if t.occurrence.len()!=68 || !t.occurrence.starts_with("occ-") ||
         !t.occurrence.as_bytes()[4..].iter().all(|c|c.is_ascii_digit()||matches!(*c,b'a'..=b'f')) ||
         !(1..=2147483647).contains(&t.generation) || !(1..=2147483647).contains(&t.epoch) ||
         !(-62135596800000..=253402300799999).contains(&t.trigger) {
         return guard("ANE_TICKET");
     }
     Ok(())
 }
 fn validate_request(q:&AneSettlement,workspace:&str)->StoreResult<()> {
     validate_ticket(&q.ticket)?;
     let bytes=q.request.as_bytes();
     if q.workspace!=workspace || !matches!(q.kind.as_str(),"STOP"|"REVIEW") || bytes.len()!=36 ||
        !bytes.iter().enumerate().all(|(i,c)|if matches!(i,8|13|18|23){*c==b'-'}else{c.is_ascii_digit()||matches!(*c,b'a'..=b'f')}) {
         return guard("ANE_SETTLEMENT_IDENTITY");
     }
     Ok(())
 }
 fn ticket_row(row:&rusqlite::Row<'_>,offset:usize)->rusqlite::Result<AneTicket> {
     Ok(AneTicket{occurrence:row.get(offset)?,generation:row.get(offset+1)?,epoch:row.get(offset+2)?,trigger:row.get(offset+3)?})
 }
 fn state_for(tx:&Transaction<'_>,t:&AneTicket)->StoreResult<Option<String>> {
     Ok(tx.query_row("SELECT state FROM attempt WHERE occurrence=? AND generation=? AND epoch=? AND trigger=?",
         params![&t.occurrence,t.generation,t.epoch,t.trigger],|r|r.get(0)).optional()?)
 }
 fn update_state(tx:&Transaction<'_>,t:&AneTicket,from:&str,to:&str)->StoreResult<()> {
     if tx.execute("UPDATE attempt SET state=? WHERE occurrence=? AND generation=? AND epoch=? AND trigger=? AND state=?",
         params![to,&t.occurrence,t.generation,t.epoch,t.trigger,from])?!=1 {return guard("ANE_STATE_CAS");}
     Ok(())
 }
 impl AneJournalStorage {
     pub(crate) fn history(&mut self)->StoreResult<Vec<AneAttempt>> {
         self.transaction(|tx|{
             let mut stmt=tx.prepare("SELECT occurrence,generation,epoch,trigger,state FROM attempt ORDER BY occurrence,generation LIMIT 1001")?;
             let rows=stmt.query_map([],|r|Ok(AneAttempt{ticket:ticket_row(r,0)?,state:r.get(4)?}))?.collect::<Result<Vec<_>,_>>()?;
             if rows.len()>1000 {return guard("ANE_JOURNAL_LIMIT");}
             for r in &rows {validate_ticket(&r.ticket)?;if !matches!(r.state.as_str(),"ISSUED"|"PRESENTED"|"CLOSED"|"UNKNOWN"|"FAILED_NO_EFFECT"|"QUIESCENT"){return guard("ANE_JOURNAL_STATE");}}
             Ok(rows)
         })
     }
     pub(crate) fn claim(&mut self,t:&AneTicket)->StoreResult<&'static str> {
         validate_ticket(t)?;
         self.transaction(|tx|{
             if tx.prepare("SELECT 1 FROM attempt WHERE state IN ('ISSUED','PRESENTED','UNKNOWN') LIMIT 1")?.exists([])? ||
                 tx.query_row("SELECT COUNT(*) FROM attempt",[],|r|r.get::<_,i64>(0))?>=1000 ||
                 tx.prepare("SELECT 1 FROM attempt WHERE occurrence=? AND generation>=?")?.exists(params![&t.occurrence,t.generation])? {return Ok("DECLINED");}
             tx.execute("INSERT INTO attempt VALUES(?,?,?,?,'ISSUED')",params![&t.occurrence,t.generation,t.epoch,t.trigger])?;
             Ok("ISSUED")
         })
     }
     pub(crate) fn record(&mut self,t:&AneTicket,outcome:&str)->StoreResult<&'static str> {
         validate_ticket(t)?;
         if !matches!(outcome,"PRESENTED"|"CLOSED"|"UNKNOWN"|"FAILED_NO_EFFECT"){return guard("ANE_RECEIPT");}
         self.transaction(|tx|{
             let Some(state)=state_for(tx,t)? else{return Ok("STALE")};
             if state==outcome {return Ok("DUPLICATE");}
             if !matches!((state.as_str(),outcome),("ISSUED","PRESENTED"|"UNKNOWN"|"FAILED_NO_EFFECT")|("PRESENTED","CLOSED"|"UNKNOWN")){return Ok("STALE");}
             update_state(tx,t,&state,outcome)?;
             Ok("RECORDED")
         })
     }
     pub(crate) fn begin_settlement(&mut self,q:&AneSettlement,review:Option<&str>)->StoreResult<&'static str> {
         validate_request(q,&self.workspace)?;
         if !match (q.kind.as_str(),review){("STOP",None)=>true,("REVIEW",Some(s))=>!s.is_empty()&&s.len()<=64&&s.bytes().all(|c|c.is_ascii_alphanumeric()||c==b'_'||c==b'-'),_=>false}{return guard("ANE_REVIEW_REQUIRED");}
         let t=&q.ticket;
         self.transaction(|tx|{
             let Some(state)=state_for(tx,t)? else{return Ok("STALE")};
             if !matches!((q.kind.as_str(),state.as_str()),("STOP","ISSUED"|"PRESENTED")|("REVIEW","UNKNOWN"))||
                 tx.prepare("SELECT 1 FROM settlement WHERE occurrence=? AND generation=? AND kind=?")?.exists(params![&t.occurrence,t.generation,&q.kind])? {return Ok("STALE");}
             update_state(tx,t,&state,"UNKNOWN")?;
             tx.execute("INSERT INTO settlement VALUES(?,?,?,?,?,?,?,'PENDING')",params![&q.request,&t.occurrence,t.generation,t.epoch,t.trigger,&q.kind,review])?;
             Ok("PENDING")
         })
     }
     pub(crate) fn finish_settlement(&mut self,q:&AneSettlement,proved:bool)->StoreResult<&'static str> {
         validate_request(q,&self.workspace)?;
         let t=&q.ticket;
         self.transaction(|tx|{
             if state_for(tx,t)?.as_deref()!=Some("UNKNOWN"){return guard("ANE_SETTLEMENT_STATE");}
             let result=if proved{"QUIESCENT"}else{"UNKNOWN"};
             if tx.execute("UPDATE settlement SET outcome=? WHERE request=? AND occurrence=? AND generation=? AND epoch=? AND trigger=? AND kind=? AND outcome='PENDING'",
                 params![result,&q.request,&t.occurrence,t.generation,t.epoch,t.trigger,&q.kind])?!=1{return guard("ANE_SETTLEMENT_CAS");}
             if proved{update_state(tx,t,"UNKNOWN","QUIESCENT")?;}
             Ok(result)
         })
     }
     pub(crate) fn settlement_history(&mut self)->StoreResult<Vec<AneSettlementRow>> {
         let workspace=self.workspace.clone();
         self.transaction(|tx|{
             let mut stmt=tx.prepare("SELECT request,occurrence,generation,epoch,trigger,kind,review,outcome FROM settlement ORDER BY rowid LIMIT 2001")?;
             let rows=stmt.query_map([],|r|Ok(AneSettlementRow{settlement:AneSettlement{request:r.get(0)?,workspace:workspace.clone(),ticket:ticket_row(r,1)?,kind:r.get(5)?},review:r.get(6)?,outcome:r.get(7)?}))?.collect::<Result<Vec<_>,_>>()?;
             if rows.len()>2000{return guard("ANE_JOURNAL_LIMIT");}
             for r in &rows{validate_request(&r.settlement,&workspace)?;if !matches!(r.outcome.as_str(),"PENDING"|"UNKNOWN"|"QUIESCENT"){return guard("ANE_SETTLEMENT_STATE");}}
             Ok(rows)
         })
     }
 }

 #[cfg(test)]
 mod typed_tests {
     use super::*;
     #[test]
     #[ignore = "requires separately authorised ordinary-user Windows target"]
     fn typed_claim_and_settlement_roundtrip() {
         let path=PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use authorised target runner")).join("ane-typed-native");
         let mut s=AneJournalStorage::open(&path,"W",true).unwrap();
         let t=AneTicket{occurrence:format!("occ-{}","a".repeat(64)),generation:1,epoch:1,trigger:10};
         let u=AneTicket{occurrence:format!("occ-{}","b".repeat(64)),..t.clone()};
         assert_eq!(s.claim(&t).unwrap(),"ISSUED");
         assert_eq!(s.claim(&u).unwrap(),"DECLINED");
         assert_eq!(s.record(&t,"CLOSED").unwrap(),"STALE");
         assert_eq!(s.record(&t,"PRESENTED").unwrap(),"RECORDED");
         let q=AneSettlement{request:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa".into(),workspace:"W".into(),ticket:t.clone(),kind:"STOP".into()};
         assert_eq!(s.begin_settlement(&q,None).unwrap(),"PENDING");
         assert_eq!(s.history().unwrap()[0].state,"UNKNOWN");
         assert_eq!(s.finish_settlement(&q,true).unwrap(),"QUIESCENT");
         assert_eq!(s.settlement_history().unwrap()[0].outcome,"QUIESCENT");
         assert_eq!(s.claim(&t).unwrap(),"DECLINED");
         assert_eq!(s.claim(&u).unwrap(),"ISSUED");
         drop(s);
         let mut s=AneJournalStorage::open(&path,"W",false).unwrap();
         assert_eq!(s.history().unwrap().iter().find(|r|r.ticket==u).unwrap().state,"UNKNOWN");
         assert_eq!(s.claim(&u).unwrap(),"DECLINED");
     }
 }


// Bounded synchronous frame endpoint; no transport, launch, renderer or OS effects.
pub(crate) struct AneJournalEndpoint {
    storage: Option<AneJournalStorage>,
    nonce: String,
    workspace: String,
    seq: u32,
    blocked: bool,
}
fn channel_integer(s:&str)->StoreResult<i64> {
    let n=s.parse::<i64>().map_err(|_|StoreError::Guard("ANE_CHANNEL_NUMBER"))?;
    if n.to_string()!=s{return guard("ANE_CHANNEL_NUMBER");} Ok(n)
}
fn channel_ticket(a:&[&str])->StoreResult<AneTicket>{
    if a.len()!=4{return guard("ANE_CHANNEL_FIELDS");}
    let t=AneTicket{occurrence:a[0].into(),generation:channel_integer(a[1])?,epoch:channel_integer(a[2])?,trigger:channel_integer(a[3])?};
    validate_ticket(&t)?;Ok(t)
}
fn channel_request(a:&[&str],w:&str)->StoreResult<AneSettlement>{
    if a.len()!=6{return guard("ANE_CHANNEL_FIELDS");}
    let q=AneSettlement{request:a[0].into(),workspace:w.into(),ticket:channel_ticket(&a[1..5])?,kind:a[5].into()};
    validate_request(&q,w)?;Ok(q)
}
fn ticket_frame(t:&AneTicket)->String{format!("{}\t{}\t{}\t{}",t.occurrence,t.generation,t.epoch,t.trigger)}
impl AneJournalEndpoint {
    pub(crate) fn new(storage:AneJournalStorage,nonce:&str)->StoreResult<Self>{
        if nonce.len()!=32||!nonce.bytes().all(|c|c.is_ascii_digit()||matches!(c,b'a'..=b'f'))||
          storage.workspace.is_empty()||storage.workspace.len()>96||!storage.workspace.bytes().all(|c|c.is_ascii_alphanumeric()||c==b'_'||c==b'-'){return guard("ANE_CHANNEL_PROFILE");}
        let workspace=storage.workspace.clone();
        Ok(Self{storage:Some(storage),nonce:nonce.into(),workspace,seq:0,blocked:false})
    }
    pub(crate) fn handle(&mut self,frame:&str)->StoreResult<String>{
        if self.blocked||self.storage.is_none()||self.seq>=16384{return guard("ANE_CHANNEL_BLOCKED");}
        let result=self.handle_inner(frame);
        if result.is_err(){self.blocked=true;}
        result
    }
    fn handle_inner(&mut self,frame:&str)->StoreResult<String>{
        if frame.is_empty()||frame.len()>524288||!frame.bytes().all(|c|c==b'\t'||(32..=126).contains(&c)){return guard("ANE_CHANNEL_FRAME");}
        let fields:Vec<&str>=frame.split('\t').collect();
        if fields.len()<3||fields[0]!=self.nonce||channel_integer(fields[1])?!=i64::from(self.seq)+1{return guard("ANE_CHANNEL_IDENTITY");}
        self.seq+=1;
        let op=fields[2];let a=&fields[3..];
        let s=self.storage.as_mut().ok_or(StoreError::Guard("ANE_CHANNEL_BLOCKED"))?;
        let rows:Vec<String>=match op {
            "HISTORY" if a.is_empty()=>s.history()?.into_iter().map(|r|format!("{}\t{}",ticket_frame(&r.ticket),r.state)).collect(),
            "SETTLEMENTS" if a.is_empty()=>{
                let mut out=Vec::new();
                for r in s.settlement_history()? {
                    let q=r.settlement;
                    let review=match(q.kind.as_str(),r.review.as_deref()){
                        ("STOP",None)=>"",
                        ("REVIEW",Some(v)) if !v.is_empty()&&v.len()<=64&&v.bytes().all(|c|c.is_ascii_alphanumeric()||c==b'_'||c==b'-')=>v,
                        _=>return guard("ANE_CHANNEL_REVIEW"),
                    };
                    out.push(format!("{}\t{}\t{}\t{}\t{}",q.request,ticket_frame(&q.ticket),q.kind,review,r.outcome));
                } out
            },
            "CLAIM"=>vec![s.claim(&channel_ticket(a)?)?.into()],
            "RECORD" if a.len()==5=>vec![s.record(&channel_ticket(&a[..4])?,a[4])?.into()],
            "BEGIN" if a.len()==7=>{
                let q=channel_request(&a[..6],&self.workspace)?;
                vec![s.begin_settlement(&q,if a[6].is_empty(){None}else{Some(a[6])})?.into()]
            },
            "FINISH" if a.len()==7=>{
                let q=channel_request(&a[..6],&self.workspace)?;
                let proved=match a[6]{"0"=>false,"1"=>true,_=>return guard("ANE_CHANNEL_FIELDS")};
                vec![s.finish_settlement(&q,proved)?.into()]
            },
            "CLOSE" if a.is_empty()=>{s.boundary()?;self.storage.take();vec!["CLOSED".into()]},
            _=>return guard("ANE_CHANNEL_FIELDS"),
        };
        let mut reply=format!("{}\t{}\t{}",self.nonce,self.seq,op);
        for row in rows {reply.push('\n');reply.push_str(&row);}
        if reply.len()>524288||!reply.bytes().all(|c|c==b'\t'||c==b'\n'||(32..=126).contains(&c)){return guard("ANE_CHANNEL_FRAME");}
        Ok(reply)
    }
}
#[cfg(test)]
mod channel_tests {
    use super::*;
    #[test]
    #[ignore = "requires separately admitted ordinary-user Windows target"]
    fn channel_roundtrip_and_replay_fence(){
        let path=PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use authorised target runner")).join("ane-channel-native");
        let s=AneJournalStorage::open(&path,"W",true).unwrap();
        let n="a".repeat(32);let mut endpoint=AneJournalEndpoint::new(s,&n).unwrap();
        let h=format!("{n}\t1\tHISTORY");assert_eq!(endpoint.handle(&h).unwrap(),h);
        let t=format!("occ-{}", "b".repeat(64));let q=format!("{n}\t2\tCLAIM\t{t}\t1\t1\t10");
        assert_eq!(endpoint.handle(&q).unwrap(),format!("{n}\t2\tCLAIM\nISSUED"));
        assert!(endpoint.handle(&q).is_err());
        assert!(endpoint.handle(&format!("{n}\t3\tHISTORY")).is_err());
        drop(endpoint);
        let mut s=AneJournalStorage::open(&path,"W",false).unwrap();
        assert_eq!(s.history().unwrap()[0].state,"UNKNOWN");
    }
}


// Length-prefixed stdio worker candidate. Only the trusted synthetic host may
// launch it with a pre-admitted private root. No renderer/OS presentation API.
pub(crate) fn serve_ane_journal(path:&Path, workspace:&str, nonce:&str, create:bool)->StoreResult<()> {
    use std::io::{Read,Write};
    // Reject malformed startup identities before any private storage creation.
    if nonce.len()!=32||!nonce.bytes().all(|c|c.is_ascii_digit()||matches!(c,b'a'..=b'f'))||
        workspace.is_empty()||workspace.len()>96||!workspace.bytes().all(|c|c.is_ascii_alphanumeric()||c==b'_'||c==b'-')||
        path.file_name().and_then(|n|n.to_str())!=Some("ane-journal"){return guard("ANE_WORKER_PROFILE");}
    let parent=path.parent().ok_or(StoreError::Guard("ANE_WORKER_PROFILE"))?;
    let _private_parent=PrivateRoot::open(parent)?;
    let mut endpoint=AneJournalEndpoint::new(AneJournalStorage::open(path,workspace,create)?,nonce)?;
    let input=std::io::stdin();
    let output=std::io::stdout();
    let mut reader=input.lock();let mut writer=output.lock();
    for _ in 0..16384 {
        let mut header=[0u8;4];
        reader.read_exact(&mut header).map_err(|_|StoreError::Guard("ANE_WORKER_READ"))?;
        let size=u32::from_be_bytes(header) as usize;
        if size==0||size>524288{return guard("ANE_WORKER_FRAME");}
        let mut data=vec![0u8;size];
        reader.read_exact(&mut data).map_err(|_|StoreError::Guard("ANE_WORKER_READ"))?;
        let frame=std::str::from_utf8(&data).map_err(|_|StoreError::Guard("ANE_WORKER_FRAME"))?;
        let reply=endpoint.handle(frame)?;
        writer.write_all(&(reply.len() as u32).to_be_bytes()).and_then(|_|writer.write_all(reply.as_bytes())).and_then(|_|writer.flush()).map_err(|_|StoreError::Guard("ANE_WORKER_WRITE"))?;
        if endpoint.storage.is_none(){
            // CLOSE receipt is emitted only after storage lease release.
            // Require transport EOF and refuse another frame.
            let mut extra=[0u8;1];
            if reader.read(&mut extra).map_err(|_|StoreError::Guard("ANE_WORKER_READ"))?!=0{return guard("ANE_WORKER_AFTER_CLOSE");}
            return Ok(());
        }
    }
    guard("ANE_WORKER_LIMIT")
}
