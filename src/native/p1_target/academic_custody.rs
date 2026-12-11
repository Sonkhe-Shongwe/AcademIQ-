//! EV-0136: fixed synthetic registered document and pending stage.
//! Trusted child of staged academic_private. Windows helpers are copied
//! unchanged from the pinned P0 file_custody.rs (02b30d5), except the fixed
//! workspace identity and removal of unused helpers. No general import API,
//! automatic pending promotion, backup, restore activation or power-loss claim.
use super::*;
#[path = "academic_backup.rs"]
pub(super) mod academic_backup;
use rusqlite::params;
use sha2::{Digest, Sha256};
use std::{fs, io::{Read, Write}};

const MAX:usize=8*1024*1024;
const WORKSPACE:&str="p1-fixture";
const KIND:&str="FILE_PROMOTION";
#[link(name="kernel32")]
unsafe extern "system" {
    fn MoveFileExW(source:*const u16,target:*const u16,flags:u32)->i32;
}
fn hash(b:&[u8])->String {
    Sha256::digest(b).iter().map(|v|format!("{v:02x}")).collect::<Vec<_>>().join("")
}
fn io<T>(r:std::io::Result<T>)->StoreResult<T> {r.map_err(|_|StoreError::Guard("CUSTODY_IO"))}
fn dir_check(root:&PrivateRoot)->StoreResult<()> {
    check_acl(root._ancestors.last().ok_or(StoreError::Guard("PATH_OPEN"))?,&root.user,true)
}
fn write_new(root:&PrivateRoot,name:&str,bytes:&[u8])->StoreResult<()> {
    dir_check(root)?;
    let sd=descriptor(&private_sddl(&root.user,false)?)?;
    let attrs=security_attributes(&sd);
    let h=unsafe {CreateFileW(wide(&root.path.join(name))?.as_ptr(),
        0x40000000|READ_CONTROL|READ_ATTRIBUTES,0,&attrs,1,0x80,null_mut())};
    if h.is_null()||h as isize == -1 {return guard("CUSTODY_EXCLUSIVE_CREATE");}
    let mut file=unsafe {File::from_raw_handle(h)};
    check_info(&file,false)?;
    check_acl(&file,&root.user,false)?;
    io(file.write_all(bytes))?;
    io(file.sync_all())?;
    Ok(())
}
fn read_optional(root:&PrivateRoot,name:&str,max:usize)->StoreResult<Option<Vec<u8>>> {
    dir_check(root)?;
    let opened=OpenOptions::new().read(true)
        .access_mode(0x80000000|READ_ATTRIBUTES|READ_CONTROL)
        .share_mode(1).custom_flags(OPEN_REPARSE_POINT|BACKUP_SEMANTICS)
        .open(root.path.join(name));
    let mut f=match opened {
        Ok(f)=>f,
        Err(e) if e.raw_os_error()==Some(2)=>return Ok(None),
        Err(_)=>return guard("CUSTODY_FILE_OPEN"),
    };
    check_info(&f,false)?;
    check_acl(&f,&root.user,false)?;
    let len=io(f.metadata())?.len();
    if len>max as u64 {return guard("CUSTODY_FILE_LIMIT");}
    let mut bytes=Vec::with_capacity(len as usize);
    io((&mut f).take(max as u64+1).read_to_end(&mut bytes))?;
    if bytes.len() as u64!=len||io(f.metadata())?.len()!=len {return guard("CUSTODY_FILE_CHANGED");}
    Ok(Some(bytes))
}
fn required(root:&PrivateRoot,name:&str,max:usize)->StoreResult<Vec<u8>> {
    read_optional(root,name,max)?.ok_or(StoreError::Guard("CUSTODY_FILE_MISSING"))
}

const REGISTERED:&[u8]=b"AcademIQ synthetic registered document v1";
const PENDING:&[u8]=b"AcademIQ synthetic pending document v1";
const REG:&str="academic-registered";
const PEND:&str="academic-pending";
const DIRS:[&str;3]=["stages","manifests","blobs"];

fn stage(k:&str)->String {format!("op-{k}.stage")}
fn manifest_name(k:&str)->String {format!("op-{k}.json")}
fn blob(bytes:&[u8])->String {format!("{}.blob",hash(bytes))}
fn manifest(k:&str,bytes:&[u8])->String {
    format!(r#"{{"version":1,"workspaceId":"p1-fixture","operationId":"{k}","sha256":"{}","byteLength":{}}}"#,hash(bytes),bytes.len())
}
fn expect(root:&PrivateRoot,name:&str,bytes:&[u8])->StoreResult<()> {
    if required(root,name,MAX)?!=bytes {return guard("ACADEMIC_CUSTODY_INTEGRITY");}
    Ok(())
}
fn exact(root:&PrivateRoot,expected:&[String])->StoreResult<()> {
    dir_check(root)?;
    let mut actual=Vec::new();
    for entry in io(fs::read_dir(&root.path))? {
        if actual.len()>=4 {return guard("ACADEMIC_CUSTODY_INVENTORY");}
        actual.push(io(entry)?.file_name().into_string().map_err(|_|StoreError::Guard("CUSTODY_FILENAME"))?);
    }
    actual.sort();
    let mut wanted=expected.to_vec();wanted.sort();
    if actual!=wanted {return guard("ACADEMIC_CUSTODY_INVENTORY");}
    Ok(())
}
fn counts(db:&Connection)->StoreResult<(i64,i64,i64,i64,i64)> {
    Ok(db.query_row("SELECT (SELECT count(*) FROM custody_operation),(SELECT count(*) FROM document_blob),(SELECT count(*) FROM academic_source),(SELECT count(*) FROM source_association),(SELECT count(*) FROM source_revision)",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?)))?)
}
// Existence check only; every present path is subsequently opened through
// the private Windows guard, rejecting reparse points and invalid ACLs.
fn present(root:&PrivateRoot,db:&Connection)->StoreResult<bool> {
    let mut any=counts(db)?!=(0,0,0,0,0);
    for name in DIRS {
        match fs::symlink_metadata(root.path.join(name)) {
            Ok(_)=>any=true,
            Err(e) if e.kind()==std::io::ErrorKind::NotFound=>(),
            Err(_)=>return guard("ACADEMIC_CUSTODY_PATH"),
        }
    }
    Ok(any)
}
fn verify_inner(db:&Connection,stages:&PrivateRoot,manifests:&PrivateRoot,blobs:&PrivateRoot)->StoreResult<()> {
    if counts(db)?!=(2,1,1,1,1) {return guard("ACADEMIC_CUSTODY_SCOPE");}
    exact(stages,&[stage(PEND)])?;
    exact(manifests,&[manifest_name(REG),manifest_name(PEND)])?;
    exact(blobs,&[blob(REGISTERED)])?;
    expect(stages,&stage(PEND),PENDING)?;
    expect(blobs,&blob(REGISTERED),REGISTERED)?;
    for (id,bytes,state,attempt) in [(REG,REGISTERED,"RECONCILED",1i64),(PEND,PENDING,"PREPARED",0i64)] {
        let m=manifest(id,bytes);
        expect(manifests,&manifest_name(id),m.as_bytes())?;
        let n:i64=db.query_row("SELECT count(*) FROM custody_operation WHERE id=? AND workspace_id=? AND kind=? AND state=? AND private_manifest_key=? AND manifest_digest=? AND attempt=?",params![id,WORKSPACE,KIND,state,id,hash(m.as_bytes()),attempt],|r|r.get(0))?;
        if n!=1 {return guard("ACADEMIC_CUSTODY_RECEIPT");}
    }
    let digest=hash(REGISTERED);
    let n:i64=db.query_row("SELECT count(*) FROM document_blob b JOIN source_revision r ON r.blob_id=b.id AND r.workspace_id=b.workspace_id JOIN source_association a ON a.source_id=r.source_id AND a.module_id=r.module_id AND a.workspace_id=r.workspace_id JOIN academic_source s ON s.id=a.source_id AND s.workspace_id=a.workspace_id WHERE b.id='B1' AND b.workspace_id=? AND b.sha256=? AND b.byte_length=? AND b.media_type='text/plain' AND b.storage_key=? AND b.state='AVAILABLE' AND r.id='R1' AND r.previous_id IS NULL AND r.import_key='synthetic-v1' AND a.module_id='M1' AND s.id='S1' AND s.kind='DOCUMENT'",params![WORKSPACE,digest,REGISTERED.len() as i64,digest],|r|r.get(0))?;
    if n!=1 {return guard("ACADEMIC_REGISTERED_BLOB");}
    Ok(())
}
// Caller already holds the owner-token scope; do not nest OwnerScope.
pub(super) fn verify_if_present(root:&PrivateRoot,db:&Connection)->StoreResult<()> {
    if !present(root,db)? {return Ok(());}
    let stages=PrivateRoot::open(&root.path.join("stages"))?;
    let manifests=PrivateRoot::open(&root.path.join("manifests"))?;
    let blobs=PrivateRoot::open(&root.path.join("blobs"))?;
    verify_inner(db,&stages,&manifests,&blobs)
}
pub(super) fn seed(store:&mut AcademicStore,now:i64)->StoreResult<()> {
    if store.blocked {return guard("CUSTODY_RECONCILE_REQUIRED");}
    if !(0..4070908800000).contains(&now) {return guard("INVALID_CLOCK");}
    let _scope=OwnerScope::enter()?;
    store.root.verify_database_family()?;
    academic_schema::verify_academic(&store.db)?;
    if present(&store.root,&store.db)? {
        verify_if_present(&store.root,&store.db)?;
        return guard("ACADEMIC_CUSTODY_EXISTS");
    }
    if academic_lifecycle::view(&store.db)?.archived {return guard("CONFLICT");}
    let result=(||->StoreResult<()>{
        let stages=PrivateRoot::create_new(&store.root.path.join("stages"))?;
        let manifests=PrivateRoot::create_new(&store.root.path.join("manifests"))?;
        let blobs=PrivateRoot::create_new(&store.root.path.join("blobs"))?;
        for (id,bytes) in [(REG,REGISTERED),(PEND,PENDING)] {
            write_new(&stages,&stage(id),bytes)?;
            expect(&stages,&stage(id),bytes)?;
            let m=manifest(id,bytes);
            write_new(&manifests,&manifest_name(id),m.as_bytes())?;
            expect(&manifests,&manifest_name(id),m.as_bytes())?;
        }
        // Same-volume promotion, no replacement/copy fallback; preserve
        // any partially created fixture on failure for later reconciliation.
        if unsafe {MoveFileExW(wide(&stages.path.join(stage(REG)))?.as_ptr(),wide(&blobs.path.join(blob(REGISTERED)))?.as_ptr(),8)}==0 {return guard("CUSTODY_MOVE");}
        expect(&blobs,&blob(REGISTERED),REGISTERED)?;
        let tx=store.db.transaction_with_behavior(crate::TransactionBehavior::Immediate)?;
        for (id,bytes,state,attempt) in [(REG,REGISTERED,"RECONCILED",1i64),(PEND,PENDING,"PREPARED",0i64)] {
            tx.execute("INSERT INTO custody_operation VALUES(?,?,?,?,?,?,?)",params![id,WORKSPACE,KIND,state,id,hash(manifest(id,bytes).as_bytes()),attempt])?;
        }
        tx.execute("INSERT INTO academic_source VALUES('S1',?,'Synthetic document','DOCUMENT',NULL,0,1)",[WORKSPACE])?;
        tx.execute("INSERT INTO source_association VALUES('S1','M1',?)",[WORKSPACE])?;
        let digest=hash(REGISTERED);
        tx.execute("INSERT INTO document_blob VALUES('B1',?,?,?,'text/plain',?,'AVAILABLE')",params![WORKSPACE,digest,REGISTERED.len() as i64,digest])?;
        tx.execute("INSERT INTO source_revision VALUES('R1',?,'S1','M1','B1',NULL,'synthetic-v1',NULL,?)",params![WORKSPACE,now])?;
        verify_inner(&tx,&stages,&manifests,&blobs)?;
        academic_schema::verify_academic(&tx)?;
        tx.commit()?;
        store.root.verify_database_family()?;
        verify_inner(&store.db,&stages,&manifests,&blobs)
    })();
    if result.is_err() {store.blocked=true;}
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    fn path(name:&str)->std::path::PathBuf {std::path::PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("Use tracked runner")).join(name)}
    fn make(name:&str)->(std::path::PathBuf,AcademicStore) {
        let p=path(name);let mut s=AcademicStore::create_new(&p,1).unwrap();
        s.seed_synthetic_custody(2).unwrap();(p,s)
    }
    #[test] fn registered_pending_survive_archive_restart_restore(){
        let (p,mut s)=make("p1-custody-lifecycle");
        let before=s.view().unwrap();s.execute("archive",Action::Archive,&before.review_digest,true,3).unwrap();
        let archived=s.view().unwrap();s.close().unwrap();
        let mut s=AcademicStore::open_existing(&p).unwrap();assert_eq!(s.view().unwrap(),archived);
        s.execute("restore",Action::Restore,&archived.review_digest,true,4).unwrap();
        let restored=s.view().unwrap();s.execute("review",Action::ReviewReminder,&restored.review_digest,true,5).unwrap();
        assert_eq!(counts(&s.db).unwrap(),(2,1,1,1,1));s.close().unwrap();
        AcademicStore::open_existing(&p).unwrap().close().unwrap();
    }
    #[test] fn corrupt_pending_blocks_reopen(){
        let(p,s)=make("p1-custody-corrupt-pending");s.close().unwrap();
        fs::write(p.join("stages").join(stage(PEND)),b"tampered synthetic fixture").unwrap();
        assert!(AcademicStore::open_existing(&p).is_err());
    }
    #[test] fn missing_registered_blocks_reopen(){
        let(p,s)=make("p1-custody-missing-registered");s.close().unwrap();
        fs::remove_file(p.join("blobs").join(blob(REGISTERED))).unwrap();
        assert!(AcademicStore::open_existing(&p).is_err());
    }
    #[test] fn untracked_stage_blocks_mutation_and_retry(){
        let(p,mut s)=make("p1-custody-orphan");let v=s.view().unwrap();
        {let _scope=OwnerScope::enter().unwrap();let root=PrivateRoot::open(&p.join("stages")).unwrap();write_new(&root,"unexpected.stage",b"synthetic orphan").unwrap();}
        assert!(s.execute("archive",Action::Archive,&v.review_digest,true,3).is_err());
        assert!(matches!(s.view(),Err(StoreError::Guard("CUSTODY_RECONCILE_REQUIRED"))));
        assert!(s.close().is_err());assert!(AcademicStore::open_existing(&p).is_err());
    }
    #[test] fn seed_replay_refuses_without_change(){
        let(p,mut s)=make("p1-custody-repeat");let before=s.view().unwrap();
        assert!(matches!(s.seed_synthetic_custody(3),Err(StoreError::Guard("ACADEMIC_CUSTODY_EXISTS"))));
        assert_eq!(s.view().unwrap(),before);s.close().unwrap();
        AcademicStore::open_existing(&p).unwrap().close().unwrap();
    }
}
