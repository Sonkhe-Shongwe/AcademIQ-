//! Bounded Windows x64 synthetic worker lifecycle under ADR-026.
//! No renderer launch API, document access or production worker. Recovery
//! is bounded to trusted same-host synthetic records. Job assignment avoids the
//! suspended-but-unassigned crash window. No handle inheritance.
use super::*;
use std::{ffi::c_void, mem::{size_of,zeroed}, os::windows::{ffi::OsStrExt,io::{AsRawHandle,FromRawHandle,OwnedHandle}},ptr::{null,null_mut},time::Instant};

type Ptr=*mut c_void;
const MARKER:&str="worker-unsettled.rec";
const REAPED:&str="worker-reaped.rec";
const PREPARED:&str="worker-prepared.rec";
const MARKER_PREFIX:&[u8]=b"synthetic-worker-v3:";
const LEGACY_PREFIX:&[u8]=b"synthetic-worker-v2:";
const RECORD_MAX:usize=128;
const MEMORY:usize=128*1024*1024;
const RESERVE:u64=500_000_000;
const MAX_PROCESSES:u32=2;
const JOB_LIMIT_FLAGS:u32=0x8|0x200|0x2000;
// D5 console-host reproduction: no hidden console allocation for either launch.
const DETACHED_PROCESS:u32=0x00000008;
const EXTENDED_STARTUPINFO_PRESENT:u32=0x00080000;
const CANCEL_CODE:u32=81;
const CLEANUP:Duration=Duration::from_secs(5);
const POLL:Duration=Duration::from_millis(20);
const MAX_DEADLINE:Duration=Duration::from_secs(30);

#[repr(C)]
struct BasicLimit {process_time:i64,job_time:i64,flags:u32,min_ws:usize,max_ws:usize,active_limit:u32,affinity:usize,priority:u32,scheduling:u32}
#[repr(C)]
struct ExtendedLimit {basic:BasicLimit,io:[u64;6],process_memory:usize,job_memory:usize,peak_process:usize,peak_job:usize}
#[repr(C)]
struct Accounting {user:i64,kernel:i64,period_user:i64,period_kernel:i64,faults:u32,total:u32,active:u32,terminated:u32}
#[repr(C)]
struct MemoryStatus {length:u32,load:u32,total_phys:u64,available_phys:u64,total_page:u64,available_page:u64,total_virtual:u64,available_virtual:u64,extended_virtual:u64}
#[repr(C)]
struct Startup {cb:u32,reserved:*mut u16,desktop:*mut u16,title:*mut u16,geometry:[u32;8],show:u16,reserved_len:u16,reserved2:*mut u8,stdin:Ptr,stdout:Ptr,stderr:Ptr}
#[repr(C)]
struct StartupEx {startup:Startup,attributes:Ptr}
#[repr(C)]
struct ProcessInfo {process:Ptr,thread:Ptr,pid:u32,tid:u32}
#[link(name="kernel32")]
unsafe extern "system" {
    fn CreateJobObjectW(attrs:Ptr,name:*const u16)->Ptr;
    fn SetInformationJobObject(job:Ptr,class:u32,info:Ptr,len:u32)->i32;
    fn QueryInformationJobObject(job:Ptr,class:u32,info:Ptr,len:u32,returned:*mut u32)->i32;
    fn TerminateJobObject(job:Ptr,code:u32)->i32;
    fn GlobalMemoryStatusEx(status:*mut MemoryStatus)->i32;
    fn GetTickCount64()->u64;
    fn QueryPerformanceCounter(value:*mut i64)->i32;
    fn QueryPerformanceFrequency(value:*mut i64)->i32;
    fn InitializeProcThreadAttributeList(list:Ptr,count:u32,flags:u32,size:*mut usize)->i32;
    fn UpdateProcThreadAttribute(list:Ptr,flags:u32,attribute:usize,value:Ptr,size:usize,previous:Ptr,returned:*mut usize)->i32;
    fn DeleteProcThreadAttributeList(list:Ptr);
    fn CreateProcessW(app:*const u16,cmd:*mut u16,pa:Ptr,ta:Ptr,inherit:i32,flags:u32,env:Ptr,cwd:*const u16,start:*mut Startup,info:*mut ProcessInfo)->i32;
    fn WaitForSingleObject(handle:Ptr,ms:u32)->u32;
    fn GetExitCodeProcess(handle:Ptr,code:*mut u32)->i32;
    fn IsProcessInJob(process:Ptr,job:Ptr,result:*mut i32)->i32;
    #[cfg(test)] fn OpenProcess(access:u32,inherit:i32,pid:u32)->Ptr;
    #[cfg(test)] fn GetProcessId(process:Ptr)->u32;
    #[cfg(test)] fn TerminateProcess(process:Ptr,code:u32)->i32;
    #[cfg(test)] #[link_name="GetLastError"] fn worker_last_error()->u32;
    #[cfg(test)] #[link_name="VirtualAlloc"] fn worker_alloc(address:Ptr,size:usize,kind:u32,protect:u32)->Ptr;
    #[cfg(test)] #[link_name="VirtualFree"] fn worker_free(address:Ptr,size:usize,kind:u32)->i32;
}
#[link(name="bcrypt")]
unsafe extern "system" {
    fn BCryptGenRandom(algorithm:Ptr,buffer:*mut u8,len:u32,flags:u32)->i32;
}
// Documented boot-relative counters. Both include sleep/hibernate. QPC is
// monotonic within a boot (cross-thread +/- one tick ordering ambiguity).
// A strict backward difference in BOTH counters, with unchanged frequency,
// is positive reset evidence on the same trusted, non-restored physical host.
// This is deliberately sufficient, not necessary: ambiguity stays blocked.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
struct BootSample {uptime:u64,ticks:u64,freq:u64}
fn boot_sample()->StoreResult<BootSample>{
    let (mut ticks,mut freq)=(0i64,0i64);
    let uptime=unsafe{GetTickCount64()};
    if unsafe{QueryPerformanceCounter(&mut ticks)}==0||
        unsafe{QueryPerformanceFrequency(&mut freq)}==0||ticks<=0||freq<=0{
        return guard("WORKER_BOOT_SAMPLE");
    }
    Ok(BootSample{uptime,ticks:ticks as u64,freq:freq as u64})
}
fn reset_proven(old:BootSample,now:BootSample)->bool{
    old.freq>0&&old.freq==now.freq&&
        now.uptime.checked_add(1000).is_some_and(|v|v<old.uptime)&&
        now.ticks.checked_add(now.freq).is_some_and(|v|v<old.ticks)
}
fn lower_hex(v:&[u8],len:usize)->bool {
    v.len()==len&&v.iter().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(b))
}
fn encode_marker(nonce:[u8;16],boot:BootSample)->Vec<u8>{
    let mut bytes=MARKER_PREFIX.to_vec();
    for b in nonce {bytes.extend(format!("{b:02x}").bytes());}
    bytes.extend(format!(":{:016x}:{:016x}:{:016x}\n",boot.uptime,boot.ticks,boot.freq).bytes());
    bytes
}
fn new_marker()->StoreResult<Vec<u8>> {
    let mut nonce=[0u8;16];
    // System-preferred Windows CSPRNG; no additional package or external service.
    if unsafe{BCryptGenRandom(null_mut(),nonce.as_mut_ptr(),16,2)}!=0 {
        return guard("WORKER_NONCE");
    }
    Ok(encode_marker(nonce,boot_sample()?))
}
fn marker_boot(bytes:&[u8])->Option<BootSample>{
    let body=bytes.strip_prefix(MARKER_PREFIX)?.strip_suffix(b"\n")?;
    let mut parts=body.split(|b|*b==b':');
    if !lower_hex(parts.next()?,32){return None;}
    fn field(v:&[u8])->Option<u64>{
        if !lower_hex(v,16){return None;}
        u64::from_str_radix(std::str::from_utf8(v).ok()?,16).ok()
    }
    let boot=BootSample{uptime:field(parts.next()?)?,ticks:field(parts.next()?)?,freq:field(parts.next()?)?};
    if parts.next().is_some()||boot.ticks==0||boot.freq==0||
        boot.ticks>i64::MAX as u64||boot.freq>i64::MAX as u64{return None;}
    Some(boot)
}
fn valid_marker(bytes:&[u8])->bool {
    marker_boot(bytes).is_some()||bytes.strip_prefix(LEGACY_PREFIX).and_then(|v|v.strip_suffix(b"\n"))
        .is_some_and(|v|lower_hex(v,32))
}
fn owned(h:Ptr)->StoreResult<OwnedHandle> {
    if h.is_null()||h as isize == -1 {return guard("WORKER_HANDLE");}
    Ok(unsafe{OwnedHandle::from_raw_handle(h)})
}
fn available()->StoreResult<u64> {
    let mut m:MemoryStatus=unsafe{zeroed()};
    m.length=size_of::<MemoryStatus>() as u32;
    if unsafe{GlobalMemoryStatusEx(&mut m)}==0 {return guard("WORKER_MEMORY_QUERY");}
    Ok(m.available_phys)
}
fn admit(bytes:u64)->StoreResult<()> {
    if bytes<RESERVE+MEMORY as u64 {return guard("WORKER_MEMORY_LIMIT");} Ok(())
}
struct Attributes {storage:Vec<usize>}
impl Attributes {
    fn new()->StoreResult<Self>{
        let mut size=0usize;
        unsafe{InitializeProcThreadAttributeList(null_mut(),1,0,&mut size);}
        if size==0||size>65536 {return guard("WORKER_ATTRIBUTE_SIZE");}
        let mut storage=vec![0usize;size.div_ceil(size_of::<usize>())];
        if unsafe{InitializeProcThreadAttributeList(storage.as_mut_ptr().cast(),1,0,&mut size)}==0 {
            return guard("WORKER_ATTRIBUTE_INIT");
        }
        Ok(Self{storage})
    }
    fn ptr(&mut self)->Ptr {self.storage.as_mut_ptr().cast()}
}
impl Drop for Attributes {fn drop(&mut self){unsafe{DeleteProcThreadAttributeList(self.ptr());}}}

struct Job {job:OwnedHandle,process:OwnedHandle}
impl Job {
    // Private callers supply only the current executable and fixed internal
    // arguments. No renderer executable, path, arguments or shell interface.
    fn launch(exe:&Path,args:&str)->StoreResult<Self> {
        let job=owned(unsafe{CreateJobObjectW(null_mut(),null())})?;
        let mut limit:ExtendedLimit=unsafe{zeroed()};
        // ACTIVE_PROCESS | JOB_MEMORY | KILL_ON_JOB_CLOSE; no breakaway.
        limit.basic.flags=JOB_LIMIT_FLAGS;
        limit.basic.active_limit=MAX_PROCESSES;
        limit.job_memory=MEMORY;
        if unsafe{SetInformationJobObject(job.as_raw_handle(),9,(&mut limit as *mut ExtendedLimit).cast(),size_of::<ExtendedLimit>() as u32)}==0 {
            return guard("WORKER_JOB_LIMIT");
        }
        Self::verify_limits(&job)?;
        let mut attrs=Attributes::new()?;
        let mut job_handle=job.as_raw_handle();
        // PROC_THREAD_ATTRIBUTE_JOB_LIST (Windows 10+).
        if unsafe{UpdateProcThreadAttribute(attrs.ptr(),0,0x0002000d,(&mut job_handle as *mut Ptr).cast(),size_of::<Ptr>(),null_mut(),null_mut())}==0 {
            return guard("WORKER_JOB_ATTRIBUTE");
        }
        let app=wide(exe)?;
        let mut cmd=vec![34u16];
        cmd.extend(exe.as_os_str().encode_wide());
        cmd.extend(format!("\" {args}").encode_utf16());
        cmd.push(0);
        let mut si:StartupEx=unsafe{zeroed()};
        si.startup.cb=size_of::<StartupEx>() as u32;
        si.attributes=attrs.ptr();
        let mut pi:ProcessInfo=unsafe{zeroed()};
        // Job list is applied by the OS at creation. No inherited handles.
        if unsafe{CreateProcessW(app.as_ptr(),cmd.as_mut_ptr(),null_mut(),null_mut(),0,EXTENDED_STARTUPINFO_PRESENT|DETACHED_PROCESS,null_mut(),null(),&mut si.startup,&mut pi)}==0 {
            return guard("WORKER_CREATE");
        }
        let process=owned(pi.process)?;
        let _thread=owned(pi.thread)?;
        Ok(Self{job,process})
    }
    fn verify_limits(job:&OwnedHandle)->StoreResult<()> {
        let mut effective:ExtendedLimit=unsafe{zeroed()};
        if unsafe{QueryInformationJobObject(job.as_raw_handle(),9,(&mut effective as *mut ExtendedLimit).cast(),size_of::<ExtendedLimit>() as u32,null_mut())}==0 {
            return guard("WORKER_LIMIT_READBACK");
        }
        if effective.basic.flags!=JOB_LIMIT_FLAGS || effective.basic.active_limit!=MAX_PROCESSES || effective.job_memory!=MEMORY {
            return guard("WORKER_LIMIT_MISMATCH");
        }
        Ok(())
    }
    fn accounting(&self)->StoreResult<Accounting>{
        let mut a:Accounting=unsafe{zeroed()};
        if unsafe{QueryInformationJobObject(self.job.as_raw_handle(),1,(&mut a as *mut Accounting).cast(),size_of::<Accounting>() as u32,null_mut())}==0 {
            return guard("WORKER_ACCOUNTING");
        } Ok(a)
    }
    fn active(&self)->StoreResult<u32>{Ok(self.accounting()?.active)}
    fn root_exit(&self)->StoreResult<Option<u32>> {
        match unsafe{WaitForSingleObject(self.process.as_raw_handle(),0)} {
            258=>Ok(None),
            0=>{let mut code=0;if unsafe{GetExitCodeProcess(self.process.as_raw_handle(),&mut code)}==0 {return guard("WORKER_EXIT");}Ok(Some(code))}
            _=>guard("WORKER_WAIT"),
        }
    }
    fn quiescent(&self)->StoreResult<Option<u32>> {
        if self.active()?!=0 {return Ok(None);}
        self.root_exit()
    }
    fn stop(&self)->StoreResult<u32>{
        if let Some(code)=self.quiescent()? {return Ok(code);}
        if unsafe{TerminateJobObject(self.job.as_raw_handle(),CANCEL_CODE)}==0 {return guard("WORKER_TERMINATE");}
        let start=Instant::now();
        loop {
            if let Some(code)=self.quiescent()? {return Ok(code);}
            if start.elapsed()>=CLEANUP {return guard("WORKER_REAP_TIMEOUT");}
            std::thread::sleep(POLL);
        }
    }
}

pub(super) fn ensure_idle(root:&PrivateRoot)->StoreResult<()> {
    let _scope=OwnerScope::enter()?;
    if read_optional(root,MARKER,RECORD_MAX)?.is_some()||read_optional(root,REAPED,RECORD_MAX)?.is_some()||read_optional(root,PREPARED,RECORD_MAX)?.is_some(){
        return guard("WORKER_RECONCILE_REQUIRED");
    }
    Ok(())
}
// Called only with the exclusive selection journal lease already held,
// or the current worker permit retaining that lease. No PID/job-name guess.
// A new launch cannot occur while either record remains. The exact nonce
// ties a durable reaping receipt to the single admitted operation.
pub(super) fn reconcile_reaped(root:&PrivateRoot,_lease:&SelectionJournal<'_>)->StoreResult<()> {
    // This scope is released before settlement enters its own. The exclusive
    // journal lease remains held. No process enumeration/termination is used.
    record_reset_receipt(root)?;
    settle_reaped(root)
}
fn record_reset_receipt(root:&PrivateRoot)->StoreResult<()>{
    let _scope=OwnerScope::enter()?;
    if read_optional(root,PREPARED,RECORD_MAX)?.is_some()||
        read_optional(root,REAPED,RECORD_MAX)?.is_some(){return Ok(());}
    if let Some(marker)=read_optional(root,MARKER,RECORD_MAX)? {
        if let Some(old)=marker_boot(&marker){
            let now=boot_sample()?;
            if reset_proven(old,now){
                // Same trusted host; kernel lifetime ended after admission.
                // Commit matching receipt before the ordinary settlement path.
                write_new(root,REAPED,&marker)?;
                if required(root,REAPED,RECORD_MAX)?!=marker{return guard("WORKER_RECEIPT_MISMATCH");}
            }
        }
    }
    Ok(())
}
fn settle_reaped(root:&PrivateRoot)->StoreResult<()> {
    {
        let _scope=OwnerScope::enter()?;
        let marker=read_optional(root,MARKER,RECORD_MAX)?;
        let proof=read_optional(root,REAPED,RECORD_MAX)?;
        let prepared=read_optional(root,PREPARED,RECORD_MAX)?;
        if let Some(p)=prepared {
            // The launch barrier is removed only after the exact unsettled
            // marker is durable, and before any CreateProcess call. While
            // the barrier exists, no launch could have been admitted.
            if proof.is_some()||!valid_marker(&p)||marker.as_ref().is_some_and(|m|m!=&p){
                return guard("WORKER_PREPARATION_MISMATCH");
            }
            if marker.is_some(){io(fs::remove_file(root.path.join(MARKER)))?;}
            io(fs::remove_file(root.path.join(PREPARED)))?;
        }else{match (marker,proof){
            (None,None)=>return Ok(()),
            (Some(_),None)=>return guard("WORKER_RECONCILE_REQUIRED"),
            (Some(m),Some(p)) if valid_marker(&m)&&m==p=>{
                io(fs::remove_file(root.path.join(MARKER)))?;
                io(fs::remove_file(root.path.join(REAPED)))?;
            }
            (None,Some(p)) if valid_marker(&p)=>{
                // Interrupted after marker removal, before receipt removal.
                io(fs::remove_file(root.path.join(REAPED)))?;
            }
            _=>return guard("WORKER_RECEIPT_MISMATCH"),
        }}
    } // Revert impersonation before ensure_idle enters its own OwnerScope.
    // The same exclusive journal lease/worker permit remains held throughout.
    ensure_idle(root)
}
#[derive(Debug,PartialEq,Eq)]
pub(super) enum Outcome {Exited(u32),Cancelled,TimedOut}
// The watchdog owns only an in-process Arc of the same Job/handles, not a
// separately opened/inherited job or a store lease. It can stop the process
// tree independently of caller polling. Marker mutation remains on owner thread.
struct Watchdog {
    stop:std::sync::mpsc::Sender<()>,
    thread:std::thread::JoinHandle<Result<bool,&'static str>>,
}
impl Watchdog {
    fn start(job:std::sync::Arc<Job>,expires:Instant)->StoreResult<Self>{
        let (stop,rx)=std::sync::mpsc::channel();
        let thread=std::thread::Builder::new().name("academiq-worker-deadline".into()).spawn(move ||{
            if rx.recv_timeout(expires.saturating_duration_since(Instant::now())).is_ok(){return Ok(false);}
            // Channel disconnect also fails closed. No SQL, marker or permit access.
            match job.quiescent(){
                Ok(Some(_))=>Ok(false),
                Ok(None)=>job.stop().map(|_|true).map_err(|_|"WORKER_WATCHDOG_REAP"),
                Err(_)=>Err("WORKER_WATCHDOG_QUERY"),
            }
        }).map_err(|_|StoreError::Guard("WORKER_WATCHDOG_START"))?;
        Ok(Self{stop,thread})
    }
    fn finish(self)->StoreResult<bool>{
        let _=self.stop.send(());
        self.thread.join().map_err(|_|StoreError::Guard("WORKER_WATCHDOG_PANIC"))?.map_err(StoreError::Guard)
    }
}
pub(super) struct Worker {
    job:std::sync::Arc<Job>,root:PrivateRoot,permit:Option<WorkPermit>,
    watchdog:Option<Watchdog>,watchdog_failed:bool,marker:Vec<u8>,
}
impl Worker {
    fn finish_watchdog(&mut self)->StoreResult<bool>{
        if self.watchdog_failed{return guard("WORKER_WATCHDOG_FAILED");}
        if let Some(w)=self.watchdog.take(){
            match w.finish(){Ok(timed_out)=>Ok(timed_out),Err(e)=>{self.watchdog_failed=true;Err(e)}}
        }else{Ok(false)}
    }
    fn record_reaped(&self)->StoreResult<()> {
        if self.permit.is_none()||self.watchdog.is_some()||self.watchdog_failed{
            return guard("WORKER_WATCHDOG_UNSETTLED");
        }
        if self.job.quiescent()?.is_none(){return guard("WORKER_STILL_ACTIVE");}
        let _scope=OwnerScope::enter()?;
        if read_optional(&self.root,PREPARED,RECORD_MAX)?.is_some(){return guard("WORKER_PREPARATION_MISMATCH");}
        if !valid_marker(&self.marker)||required(&self.root,MARKER,RECORD_MAX)?!=self.marker {
            return guard("WORKER_MARKER");
        }
        // Exclusive creation and sync_all via guarded custody helper.
        write_new(&self.root,REAPED,&self.marker)?;
        if required(&self.root,REAPED,RECORD_MAX)?!=self.marker{return guard("WORKER_RECEIPT_MISMATCH");}
        Ok(())
    }
    fn clear(&mut self)->StoreResult<()> {
        self.record_reaped()?;
        settle_reaped(&self.root)?;
        self.permit.take();
        Ok(())
    }
    pub(super) fn wait(&mut self,timeout:Duration)->StoreResult<Outcome> {
        if self.permit.is_none()||timeout>Duration::from_secs(30){return guard("WORKER_WAIT_LIMIT");}
        let start=Instant::now();
        loop {
            if let Some(code)=self.job.quiescent()? {
                let expired=self.finish_watchdog()?;
                self.clear()?;
                return Ok(if expired{Outcome::TimedOut}else{Outcome::Exited(code)});
            }
            if start.elapsed()>=timeout {
                self.finish_watchdog()?;
                self.job.stop()?;self.clear()?;return Ok(Outcome::TimedOut);
            }
            std::thread::sleep(POLL);
        }
    }
    pub(super) fn cancel(&mut self)->StoreResult<Outcome> {
        if self.permit.is_none(){return guard("WORKER_SETTLED");}
        let expired=self.finish_watchdog()?;
        if let Some(code)=self.job.quiescent()? {
            self.clear()?;return Ok(if expired{Outcome::TimedOut}else{Outcome::Exited(code)});
        }
        self.job.stop()?;self.clear()?;Ok(Outcome::Cancelled)
    }
}
impl Drop for Worker {
    fn drop(&mut self){
        if self.permit.is_some() && self.finish_watchdog().is_ok() && self.job.stop().is_ok(){let _=self.clear();}
        // On failure leave the durable marker. Closing the last job handle
        // kills associated processes; no restart may assume that is reaped.
    }
}

// The first native slice admits only exact synthetic test payloads. A real
// worker executable/IPC adapter and production integration are later work.
#[cfg(test)]
pub(super) enum Fixture {Exit,Tree,Sleep,Cap,Memory}
#[cfg(test)]
pub(super) fn launch(controller:&ActiveController<'_>,epoch:u32,fixture:Fixture)->StoreResult<Worker> {
    launch_with_deadline(controller,epoch,fixture,MAX_DEADLINE)
}
#[cfg(test)]
fn launch_with_deadline(controller:&ActiveController<'_>,epoch:u32,fixture:Fixture,deadline:Duration)->StoreResult<Worker>{
    if deadline.is_zero()||deadline>MAX_DEADLINE{return guard("WORKER_DEADLINE_LIMIT");}
    let case=payload_name(match fixture {
        Fixture::Exit=>"payload_exit", Fixture::Tree=>"payload_tree", Fixture::Sleep=>"payload_sleep",
        Fixture::Cap=>"payload_cap", Fixture::Memory=>"payload_memory",
    });
    launch_bound(controller,epoch,&format!("--ignored --exact {case} --nocapture"),deadline)
}
fn launch_bound(controller:&ActiveController<'_>,epoch:u32,args:&str,deadline:Duration)->StoreResult<Worker>{
    if deadline.is_zero()||deadline>MAX_DEADLINE{return guard("WORKER_DEADLINE_LIMIT");}
    let permit=controller.begin_work(epoch)?;
    ensure_idle(&controller.root)?;
    admit(available()?)?;
    let root={let _scope=OwnerScope::enter()?;PrivateRoot::open(&controller.root.path)?};
    let exe=io(std::env::current_exe())?;
    let marker=new_marker()?;
    prepare_launch(&root,&marker,0)?;
    // Only after the barrier was removed and verified absent may creation
    // occur. A marker without a barrier or proof is still uncertain.
    let expires=Instant::now()+deadline;
    let job=std::sync::Arc::new(Job::launch(&exe,args)?);
    let watchdog=Watchdog::start(job.clone(),expires)?;
    Ok(Worker{job,root,permit:Some(permit),watchdog:Some(watchdog),watchdog_failed:false,marker})
}

// Shared bounded synthetic launch boundary. Only tests select crash points.
fn prepare_launch(root:&PrivateRoot,marker:&[u8],point:u8)->StoreResult<()> {
    let _scope=OwnerScope::enter()?;
    if !valid_marker(marker)||read_optional(root,PREPARED,RECORD_MAX)?.is_some()||
        read_optional(root,MARKER,RECORD_MAX)?.is_some()||read_optional(root,REAPED,RECORD_MAX)?.is_some(){
        return guard("WORKER_RECONCILE_REQUIRED");
    }
    write_new(root,PREPARED,marker)?;
    if required(root,PREPARED,RECORD_MAX)?!=marker{return guard("WORKER_PREPARATION_MISMATCH");}
    #[cfg(test)]
    if point==1{std::process::exit(103);}
    #[cfg(not(test))]
    if point!=0{return guard("WORKER_PREPARATION_MISMATCH");}
    write_new(root,MARKER,marker)?;
    if required(root,MARKER,RECORD_MAX)?!=marker{return guard("WORKER_MARKER");}
    #[cfg(test)]
    if point==2{std::process::exit(104);}
    io(fs::remove_file(root.path.join(PREPARED)))?;
    if read_optional(root,PREPARED,RECORD_MAX)?.is_some(){return guard("WORKER_PREPARATION_MISMATCH");}
    // This scope drops on return, before process creation.
    Ok(())
}
// Fixed synthetic desktop payloads use the same exact job admission, deadline,
 // durable marker and settlement code as the verified libtest route.
pub(super) fn launch_desktop(c:&ActiveController<'_>,epoch:u32)->StoreResult<Worker>{
    launch_bound(c,epoch,"--academiq-p0-worker",Duration::from_secs(15))
}
pub(super) fn observe_desktop(w:&Worker)->StoreResult<()> {
    let start=Instant::now();
    while w.job.active()?!=2 {
        if w.job.root_exit()?.is_some()||start.elapsed()>=Duration::from_secs(5){
            return guard("DESKTOP_WORKER_TREE");
        }
        std::thread::sleep(POLL);
    }
    Job::verify_limits(&w.job.job)?;
    println!("DESKTOP_WORKER_OVERLAP_BEGIN active=2 cap=2 memory={MEMORY}");
    // Fixed overlap observation; no long job or untrusted data. The watchdog
    // remains independent. Retain the same system reserve throughout sampling.
    let start=Instant::now();
    while start.elapsed()<Duration::from_secs(4){
        if available()?<RESERVE{return guard("WORKER_MEMORY_LIMIT");}
        if w.job.active()?!=2||w.job.root_exit()?.is_some(){return guard("DESKTOP_WORKER_TREE");}
        std::thread::sleep(Duration::from_millis(100));
    }
    Ok(())
}
pub(super) fn verify_desktop_cancel(w:&mut Worker)->StoreResult<()> {
    if w.cancel()?!=Outcome::Cancelled||w.job.active()?!=0||w.job.root_exit()?!=Some(CANCEL_CODE){
        return guard("DESKTOP_WORKER_CANCEL");
    }
    ensure_idle(&w.root)?;
    println!("DESKTOP_WORKER_OVERLAP_END active=0 root_exit=81");
    Ok(())
}
// Called by the desktop executable before any UI, data path or IPC setup.
// Only an exact fixed mode is accepted, and only inside an OS job. Neither
// payload reads files, invokes SQL, accepts work nor inherits handles.
pub(super) fn desktop_payload(leaf:bool)->i32{
    let result=(||->StoreResult<i32>{
        let mut member=0;
        // Pseudo-handle is not owned or closed.
        if unsafe{IsProcessInJob(-1isize as Ptr,null_mut(),&mut member)}==0||member==0{
            return guard("DESKTOP_WORKER_JOB");
        }
        if leaf {std::thread::sleep(Duration::from_secs(12));return Ok(90);}
        let exe=io(std::env::current_exe())?;
        let app=wide(&exe)?;
        let mut cmd=vec![34u16];
        cmd.extend(exe.as_os_str().encode_wide());
        cmd.extend("\" --academiq-p0-worker-leaf".encode_utf16());
        cmd.push(0);
        let mut si:Startup=unsafe{zeroed()};
        si.cb=size_of::<Startup>() as u32;
        let mut pi:ProcessInfo=unsafe{zeroed()};
        if unsafe{CreateProcessW(app.as_ptr(),cmd.as_mut_ptr(),null_mut(),null_mut(),0,DETACHED_PROCESS,null_mut(),null(),&mut si,&mut pi)}==0{
            return guard("DESKTOP_WORKER_CHILD");
        }
        let child=owned(pi.process)?;
        let _thread=owned(pi.thread)?;
        let mut in_job=0;
        if unsafe{IsProcessInJob(child.as_raw_handle(),null_mut(),&mut in_job)}==0||in_job==0{
            return guard("DESKTOP_WORKER_JOB");
        }
        // No breakaway; the exact parent job has cap 2 and kills on last close.
        // Root remains live so the controller can positively observe both.
        std::thread::sleep(Duration::from_secs(12));
        Ok(90)
    })();
    result.unwrap_or(84)
}
#[cfg(test)]
fn payload_name(name:&str)->String {
    // libtest names omit the leading crate name included by module_path!().
    format!("{}::{name}",module_path!().split_once("::").expect("nested module").1)
}
#[cfg(test)]
#[test]
#[ignore="subprocess payload only"]
fn payload_exit() {std::process::exit(82);}
#[cfg(test)]
#[test]
#[ignore="subprocess payload only"]
fn payload_sleep(){std::thread::sleep(Duration::from_secs(10));}
#[cfg(test)]
fn ready_path()->PathBuf {
    let name=if std::env::var_os("ACADEMIQ_WORKER_CRASH_CHILD").is_some() {
        "worker-crash-tree-ready.rec"
    }else{"worker-tree-ready.rec"};
    PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(name)
}
#[cfg(test)]
#[test]
#[ignore="subprocess payload only"]
fn payload_descendant(){
    use std::io::Write as _;
    let mut ready=fs::OpenOptions::new().write(true).create_new(true).open(ready_path()).unwrap();
    write!(ready,"{}",std::process::id()).unwrap();
    ready.sync_all().unwrap();
    drop(ready);
    // Bounded even if the test harness itself fails. No user work or files.
    if std::env::var_os("ACADEMIQ_WORKER_CRASH_CHILD").is_some() {
        std::thread::sleep(Duration::from_secs(30));
        std::process::exit(90); // distinguish natural completion from job close
    }
    std::thread::sleep(Duration::from_secs(15));
}
#[cfg(test)]
fn abort_fixture_child(process:&OwnedHandle,code:i32)->! {
    // This handle refers only to the exact synthetic child just created below.
    unsafe {
        if WaitForSingleObject(process.as_raw_handle(),0)==258 {
            let _=TerminateProcess(process.as_raw_handle(),code as u32);
            let _=WaitForSingleObject(process.as_raw_handle(),2000);
        }
    }
    std::process::exit(code);
}
#[cfg(test)]
#[test]
#[ignore="subprocess payload only"]
fn payload_tree(){
    // Same direct Windows creation semantics as the root: explicit executable,
    // no stdio or inherited handles, no shell and no breakaway flag. Descendant
    // must inherit the root's job through the OS. No new job assignment.
    let exe=std::env::current_exe().unwrap();
    let app=wide(&exe).unwrap();
    let mut cmd=vec![34u16];
    cmd.extend(exe.as_os_str().encode_wide());
    cmd.extend(format!("\" --ignored --exact {} --nocapture",payload_name("payload_descendant")).encode_utf16());
    cmd.push(0);
    let mut si:Startup=unsafe{zeroed()};
    si.cb=size_of::<Startup>() as u32;
    let mut pi:ProcessInfo=unsafe{zeroed()};
    if unsafe{CreateProcessW(app.as_ptr(),cmd.as_mut_ptr(),null_mut(),null_mut(),0,DETACHED_PROCESS,null_mut(),null(),&mut si,&mut pi)}==0 {
        std::process::exit(84);
    }
    let child=owned(pi.process).unwrap();
    let _thread=owned(pi.thread).unwrap();
    let mut member=0;
    if unsafe{IsProcessInJob(child.as_raw_handle(),null_mut(),&mut member)}==0||member==0 {
        abort_fixture_child(&child,85);
    }
    let start=Instant::now();
    let expected=pi.pid.to_string();
    loop {
        if unsafe{WaitForSingleObject(child.as_raw_handle(),0)}!=258 {
            abort_fixture_child(&child,86);
        }
        if fs::read_to_string(ready_path()).is_ok_and(|s|s==expected) {break;}
        if start.elapsed()>=Duration::from_secs(3){abort_fixture_child(&child,87);}
        std::thread::sleep(POLL);
    }
    // Exact child code has executed and is still live. Parent will independently
    // check that the *specific* outer job accounts for both processes.
    std::process::exit(83);
}

// Exact synthetic test executable only. No inherited handles, shell or
// breakaway. The first child occupies the second job slot.
#[cfg(test)]
fn spawn_cap_child()->Result<OwnedHandle,u32>{
    let exe=std::env::current_exe().unwrap();
    let app=wide(&exe).unwrap();
    let mut cmd=vec![34u16];
    cmd.extend(exe.as_os_str().encode_wide());
    cmd.extend(format!("\" --ignored --exact {} --nocapture",payload_name("payload_sleep")).encode_utf16());
    cmd.push(0);
    let mut si:Startup=unsafe{zeroed()};
    si.cb=size_of::<Startup>() as u32;
    let mut pi:ProcessInfo=unsafe{zeroed()};
    if unsafe{CreateProcessW(app.as_ptr(),cmd.as_mut_ptr(),null_mut(),null_mut(),0,DETACHED_PROCESS,null_mut(),null(),&mut si,&mut pi)}==0 {
        return Err(unsafe{worker_last_error()});
    }
    let h=owned(pi.process).unwrap();
    let _thread=owned(pi.thread).unwrap();
    Ok(h)
}
#[cfg(test)]
#[test]
#[ignore="subprocess payload only"]
fn payload_cap(){
    let first=spawn_cap_child().unwrap();
    if unsafe{WaitForSingleObject(first.as_raw_handle(),0)}!=258 {
        abort_fixture_child(&first,92);
    }
    match spawn_cap_child(){
        Ok(second)=>{
            // Unexpected admission: clean up only our own created child handles.
            unsafe{
                let _=TerminateProcess(second.as_raw_handle(),98);
                let _=WaitForSingleObject(second.as_raw_handle(),2000);
            }
            abort_fixture_child(&first,98);
        }
        Err(1816)=>{},
        Err(_)=>abort_fixture_child(&first,92),
    }
    if unsafe{WaitForSingleObject(first.as_raw_handle(),0)}!=258 {
        abort_fixture_child(&first,92);
    }
    // Confirm the first child was live and remains alive after denial.
    // Release it using its exact creation handle before returning success.
    if unsafe{TerminateProcess(first.as_raw_handle(),81)}==0 ||
        unsafe{WaitForSingleObject(first.as_raw_handle(),2000)}!=0 {
        abort_fixture_child(&first,92);
    }
    std::process::exit(91);
}
#[cfg(test)]
#[test]
#[ignore="subprocess payload only"]
fn payload_memory(){
    // Commit a small positive control; then request more committed memory
    // than the entire job limit. Do not touch or fill the large allocation.
    const COMMIT_RESERVE:u32=0x3000;
    const PAGE_READWRITE:u32=4;
    const RELEASE:u32=0x8000;
    let small=unsafe{worker_alloc(null_mut(),1024*1024,COMMIT_RESERVE,PAGE_READWRITE)};
    if small.is_null() || unsafe{worker_free(small,0,RELEASE)}==0 {
        std::process::exit(92);
    }
    let large=unsafe{worker_alloc(null_mut(),MEMORY+1024*1024,COMMIT_RESERVE,PAGE_READWRITE)};
    if !large.is_null(){
        let _=unsafe{worker_free(large,0,RELEASE)};
        std::process::exit(97);
    }
    let err=unsafe{worker_last_error()};
    std::process::exit(match err{8=>93,1455=>94,1816=>95,_=>96});
}

#[cfg(test)]
mod tests {
    use super::*;
    use super::super::tests::{setup,first};
    #[test] fn admission_arithmetic(){
        assert!(admit(RESERVE+MEMORY as u64-1).is_err());
        assert!(admit(RESERVE+MEMORY as u64).is_ok());
        assert_eq!(size_of::<BasicLimit>(),64);
        assert_eq!(size_of::<ExtendedLimit>(),144);
        assert_eq!(size_of::<Startup>(),104);
        assert_eq!(size_of::<StartupEx>(),112);
        assert_eq!(size_of::<Accounting>(),48);
        println!("NATIVE_WORKER_ADMISSION_VERIFIED");
    }
    #[test] fn completed_root_reaped(){
        let (r,a,_)=setup("worker-exit");let (c,_)=first(&r,&a);
        let mut w=launch(&c,1,Fixture::Exit).unwrap();
        Job::verify_limits(&w.job.job).unwrap();
        println!("NATIVE_WORKER_LIMIT_READBACK_VERIFIED flags=0x2208 cap=2 memory=134217728");
        assert_eq!(w.wait(Duration::from_secs(5)).unwrap(),Outcome::Exited(82));
        assert_eq!(w.job.active().unwrap(),0);c.close().unwrap();
        println!("NATIVE_WORKER_EXIT_VERIFIED");
    }
    #[repr(C)]
    struct TestPidList {assigned:u32,count:u32,pids:[usize;8]}
    // Exact PID membership, not inferred from cumulative job counters.
    fn job_pids(job:&Job)->Vec<usize>{
        let mut list:TestPidList=unsafe{zeroed()};
        assert_ne!(unsafe{QueryInformationJobObject(job.job.as_raw_handle(),3,(&mut list as *mut TestPidList).cast(),size_of::<TestPidList>() as u32,null_mut())},0,"job PID query failed");
        assert_eq!(list.assigned,list.count,"incomplete job PID list");
        assert!(list.count as usize<=list.pids.len(),"job PID list overflow");
        list.pids[..list.count as usize].to_vec()
    }
    #[test] fn descendant_blocks_activation_until_reaped(){
        let (r,a,b)=setup("worker-tree");let (mut c,one)=first(&r,&a);
        let mut w=launch(&c,1,Fixture::Tree).unwrap();
        let start=Instant::now();
        while w.job.root_exit().unwrap().is_none(){
            assert!(start.elapsed()<Duration::from_secs(5));std::thread::sleep(POLL);
        }
        let root_code=w.job.root_exit().unwrap();
        let accounting=w.job.accounting().unwrap();
        println!("NATIVE_WORKER_TREE_DIAGNOSTIC root={root_code:?} total={} active={} limit_terminated={}",accounting.total,accounting.active,accounting.terminated);
        assert_eq!(root_code,Some(83),"root fixture: 84 create, 85 membership, 86 early exit, 87 readiness timeout");
        let pid:u32=fs::read_to_string(ready_path()).unwrap().parse().unwrap();
        assert_ne!(pid,0);
        assert_ne!(pid,unsafe{GetProcessId(w.job.process.as_raw_handle())});
        // Read-only/synchronization access; never terminate a PID opened this way.
        let descendant=owned(unsafe{OpenProcess(0x00101000,0,pid)}).unwrap();
        let mut member=0;
        assert_ne!(unsafe{IsProcessInJob(descendant.as_raw_handle(),w.job.job.as_raw_handle(),&mut member)},0);
        assert_ne!(member,0,"ready descendant is outside the exact supervisor job");
        assert_eq!(unsafe{WaitForSingleObject(descendant.as_raw_handle(),0)},258,"ready descendant already exited");
        let pids=job_pids(&w.job);
        println!("NATIVE_WORKER_TREE_MEMBERS assigned={} exact_descendant=true",pids.len());
        assert!(pids.contains(&(pid as usize)));
        assert_eq!(accounting.total,2,"unexpected extra lifetime job associations in detached fixture");
        assert!((1..=MAX_PROCESSES).contains(&accounting.active),"unexpected active association count");
        assert!(pids.len()<=MAX_PROCESSES as usize,"job PID population exceeds active limit");
        println!("NATIVE_WORKER_TREE_READY_VERIFIED");
        assert!(matches!(c.activate("two",Some(&one),&b,true),Err(StoreError::Guard("ACTIVATION_BUSY"))));
        // Independently wait on the known descendant's process handle and release
        // it as soon as signaled so observer references cannot stall job drain.
        let watch=std::thread::spawn(move || -> StoreResult<u32> {
            if unsafe{WaitForSingleObject(descendant.as_raw_handle(),5000)}!=0 {return guard("DESCENDANT_EXIT_WAIT");}
            let mut code=0;
            if unsafe{GetExitCodeProcess(descendant.as_raw_handle(),&mut code)}==0 {return guard("DESCENDANT_EXIT_CODE");}
            Ok(code)
        });
        let outcome=w.cancel();
        let descendant_code=watch.join().unwrap().unwrap();
        assert_eq!(descendant_code,CANCEL_CODE,"descendant did not exit via job cancellation");
        assert_eq!(outcome.unwrap(),Outcome::Cancelled);
        assert_eq!(w.job.active().unwrap(),0);
        assert!(job_pids(&w.job).is_empty());
        println!("NATIVE_WORKER_DESCENDANT_EXIT_VERIFIED code={descendant_code}");
        assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);c.close().unwrap();
        println!("NATIVE_WORKER_TREE_QUIESCENCE_VERIFIED");
    }
    #[test] fn process_limit_enforced(){
        let (r,a,_)=setup("worker-cap");let (c,_)=first(&r,&a);
        let mut w=launch(&c,1,Fixture::Cap).unwrap();
        Job::verify_limits(&w.job.job).unwrap();
        assert_eq!(w.wait(Duration::from_secs(10)).unwrap(),Outcome::Exited(91),
            "cap fixture: 91 third process denied with 1816; 92 other failure; 98 unexpected admission");
        assert_eq!(w.job.active().unwrap(),0);
        assert!(job_pids(&w.job).is_empty());
        c.close().unwrap();
        println!("NATIVE_WORKER_PROCESS_CAP_ENFORCED cap=2 error=1816");
    }
    #[test] fn committed_memory_limit_enforced(){
        let (r,a,_)=setup("worker-memory");let (c,_)=first(&r,&a);
        let mut w=launch(&c,1,Fixture::Memory).unwrap();
        Job::verify_limits(&w.job.job).unwrap();
        let outcome=w.wait(Duration::from_secs(10)).unwrap();
        let err=match outcome{
            Outcome::Exited(93)=>8,Outcome::Exited(94)=>1455,Outcome::Exited(95)=>1816,
            other=>panic!("memory fixture unexpected result: {other:?} (92 small control failed; 96 unexpected error; 97 over-limit allocation succeeded)"),
        };
        assert_eq!(w.job.active().unwrap(),0);
        assert!(job_pids(&w.job).is_empty());
        c.close().unwrap();
        println!("NATIVE_WORKER_MEMORY_CAP_ENFORCED limit={MEMORY} requested={} error={err}",MEMORY+1024*1024);
    }
    #[test] fn unattended_deadline_reaps_before_caller_settlement(){
        let (r,a,b)=setup("worker-deadline");let (mut c,one)=first(&r,&a);
        let started=Instant::now();
        let mut w=launch_with_deadline(&c,1,Fixture::Sleep,Duration::from_secs(2)).unwrap();
        assert_eq!(unsafe{WaitForSingleObject(w.job.process.as_raw_handle(),0)},258);
        // Do not call wait/cancel/drop or any worker polling API to cause termination.
        assert_eq!(unsafe{WaitForSingleObject(w.job.process.as_raw_handle(),7000)},0);
        let elapsed=started.elapsed();
        assert_eq!(w.job.root_exit().unwrap(),Some(CANCEL_CODE));
        assert!(elapsed<Duration::from_secs(9),"unattended deadline exceeded observation budget");
        assert!(r.path.join("activation").join(MARKER).is_file(),"watchdog must not clear durable marker");
        assert!(matches!(c.activate("two",Some(&one),&b,true),Err(StoreError::Guard("ACTIVATION_BUSY"))));
        assert_eq!(w.wait(Duration::from_secs(5)).unwrap(),Outcome::TimedOut);
        assert_eq!(w.job.active().unwrap(),0);
        assert!(job_pids(&w.job).is_empty());
        ensure_idle(&c.root).unwrap();
        assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
        c.close().unwrap();
        println!("NATIVE_WORKER_UNATTENDED_DEADLINE_VERIFIED elapsed_ms={} code=81",elapsed.as_millis());
    }
    #[test] fn rejects_invalid_deadline_before_marker(){
        let (r,a,_)=setup("worker-invalid-deadline");let (c,_)=first(&r,&a);
        for deadline in [Duration::ZERO,MAX_DEADLINE+Duration::from_millis(1)] {
            assert!(matches!(launch_with_deadline(&c,1,Fixture::Sleep,deadline),Err(StoreError::Guard("WORKER_DEADLINE_LIMIT"))));
            ensure_idle(&c.root).unwrap();
        }
        c.close().unwrap();
        println!("NATIVE_WORKER_INVALID_DEADLINE_REJECTED");
    }
    #[test] fn timeout_and_stale_epoch(){
        let (r,a,_)=setup("worker-timeout");let (c,_)=first(&r,&a);
        assert!(matches!(launch(&c,2,Fixture::Sleep),Err(StoreError::Guard("STALE_STORE_EPOCH"))));
        let mut w=launch(&c,1,Fixture::Sleep).unwrap();
        assert!(launch(&c,1,Fixture::Sleep).is_err());
        assert_eq!(w.wait(Duration::from_millis(100)).unwrap(),Outcome::TimedOut);
        assert_eq!(w.job.active().unwrap(),0);c.close().unwrap();
        println!("NATIVE_WORKER_TIMEOUT_VERIFIED");
    }
    #[test] fn drop_reaps_and_releases(){
        let (r,a,b)=setup("worker-drop");let (mut c,one)=first(&r,&a);
        drop(launch(&c,1,Fixture::Sleep).unwrap());
        ensure_idle(&c.root).unwrap();
        assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);c.close().unwrap();
        println!("NATIVE_WORKER_DROP_VERIFIED");
    }
    // Parent only kills its own explicitly spawned synthetic supervisor using
    // the creation handle. The observed worker is never terminated by PID.
    struct SupervisorChild(std::process::Child);
    impl Drop for SupervisorChild {
        fn drop(&mut self) {
            if matches!(self.0.try_wait(),Ok(None)) {
                let _=self.0.kill();
                let _=self.0.wait();
            }
        }
    }
    fn crash_path(name:&str)->PathBuf {
        PathBuf::from(std::env::var_os("ACADEMIQ_FIXTURE_ROOT").expect("tracked runner")).join(name)
    }
    #[test] fn abrupt_supervisor_death_blocks_restart(){
        let ready=crash_path("worker-crash-supervisor-ready.rec");
        if std::env::var_os("ACADEMIQ_WORKER_CRASH_CHILD").is_some() {
            let r=PrivateRoot::open(&crash_path("activation-root-worker-crash")).unwrap();
            let c=ActiveController::open(&r,false).unwrap();
            let mut w=launch(&c,1,Fixture::Tree).unwrap();
            let start=Instant::now();
            while w.job.root_exit().unwrap().is_none() {
                assert!(start.elapsed()<Duration::from_secs(5));std::thread::sleep(POLL);
            }
            assert_eq!(w.job.root_exit().unwrap(),Some(83));
            let pid:u32=fs::read_to_string(ready_path()).unwrap().parse().unwrap();
            let h=owned(unsafe{OpenProcess(0x00101000,0,pid)}).unwrap();
            let mut member=0;
            assert_ne!(unsafe{IsProcessInJob(h.as_raw_handle(),w.job.job.as_raw_handle(),&mut member)},0);
            assert_ne!(member,0);
            assert_eq!(unsafe{WaitForSingleObject(h.as_raw_handle(),0)},258);
            assert_eq!(w.job.accounting().unwrap().total,2);
            assert!(job_pids(&w.job).contains(&(pid as usize)));
            // Release this observer handle, but retain the unique job handle.
            drop(h);
            {
                use std::io::Write as _;
                let mut f=fs::OpenOptions::new().write(true).create_new(true).open(&ready).unwrap();
                write!(f,"{pid}").unwrap();f.sync_all().unwrap();
            }
            // Parent terminates us during this interval. Fallback is bounded
            // and has a different code; never mistake a graceful exit for crash.
            std::thread::sleep(Duration::from_secs(25));
            w.cancel().unwrap();
            c.close().unwrap();
            std::process::exit(89);
        }
        let (r,a,b)=setup("worker-crash");
        let one={
            let (mut c,one)=first(&r,&a);
            c.rename(1,"edit",2,"Crash preserved live edit",3).unwrap();
            c.close().unwrap();one
        };
        let log=fs::OpenOptions::new().write(true).create_new(true).open(crash_path("worker-crash-supervisor.log")).unwrap();
        let err=log.try_clone().unwrap();
        let mut child=SupervisorChild(std::process::Command::new(std::env::current_exe().unwrap())
            .args(["--exact",&format!("{}::abrupt_supervisor_death_blocks_restart",module_path!().split_once("::").unwrap().1),"--nocapture"])
            .env("ACADEMIQ_WORKER_CRASH_CHILD","1")
            .stdin(std::process::Stdio::null()).stdout(std::process::Stdio::from(log)).stderr(std::process::Stdio::from(err)).spawn().unwrap());
        let start=Instant::now();
        let pid:u32=loop {
            assert!(child.0.try_wait().unwrap().is_none(),"supervisor exited before readiness; inspect child log");
            if let Ok(s)=fs::read_to_string(&ready) {
                if let Ok(pid)=s.parse::<u32>() {
                    // Compare against the independently completed worker record.
                    if fs::read_to_string(crash_path("worker-crash-tree-ready.rec")).is_ok_and(|v|v==s) {break pid;}
                }
            }
            assert!(start.elapsed()<Duration::from_secs(15),"supervisor readiness deadline; inspect child log");
            std::thread::sleep(POLL);
        };
        assert_ne!(pid,0);assert_ne!(pid,child.0.id());
        let descendant=owned(unsafe{OpenProcess(0x00101000,0,pid)}).unwrap();
        assert_eq!(unsafe{WaitForSingleObject(descendant.as_raw_handle(),0)},258);
        assert!(child.0.try_wait().unwrap().is_none());
        println!("NATIVE_WORKER_CRASH_LIVE_DESCENDANT_VERIFIED");
        // Abrupt Windows termination bypasses Rust Drop. Only the creation
        // handle of this exact synthetic supervisor may be terminated.
        assert_ne!(unsafe{TerminateProcess(child.0.as_raw_handle(),88)},0);
        assert_eq!(unsafe{WaitForSingleObject(child.0.as_raw_handle(),5000)},0);
        assert_eq!(child.0.wait().unwrap().code(),Some(88));
        assert_eq!(unsafe{WaitForSingleObject(descendant.as_raw_handle(),5000)},0,"descendant not terminated after supervisor death");
        // Kill-on-close exit code is OS-defined; do not assume CANCEL_CODE.
        let mut code=0;
        assert_ne!(unsafe{GetExitCodeProcess(descendant.as_raw_handle(),&mut code)},0);
        assert_ne!(code,90,"descendant completed naturally rather than job close");
        drop(descendant);
        println!("NATIVE_WORKER_CRASH_REAP_VERIFIED supervisor=88 descendant_exit={code}");
        let marker=r.path.join("activation").join(MARKER);
        let before=fs::read(&marker).unwrap();
        assert!(valid_marker(&before));
        assert!(!r.path.join("activation").join(REAPED).exists());
        assert!(matches!(ActiveController::open(&r,false),Err(StoreError::Guard("WORKER_RECONCILE_REQUIRED"))));
        // Test-only logical data check while holding the guarded journal lease.
        // No production recovery bypass, marker clearing or replay is allowed.
        let journal=SelectionJournal::open(&r,false).unwrap();
        assert_eq!(journal.current().unwrap(),Some(one));
        let active=PrivateStore::open_existing(&r.path.join("activation").join("active-one")).unwrap();
        assert_eq!(active.db.query_row("SELECT name FROM workspace",[],|row|row.get::<_,String>(0)).unwrap(),"Crash preserved live edit");
        active.close().unwrap();drop(journal);
        assert_eq!(validate_generation(&r,"one").unwrap(),a);
        assert_eq!(validate_generation(&r,"two").unwrap(),b);
        assert!(!r.path.join("activation").join("active-two").exists());
        assert_eq!(fs::read(&marker).unwrap(),before);
        assert!(!reset_proven(marker_boot(&before).unwrap(),boot_sample().unwrap()));
        {
            use std::io::Write as _;
            let mut snapshot=fs::OpenOptions::new().write(true).create_new(true)
                .open(crash_path("worker-crash-original-marker.rec")).unwrap();
            snapshot.write_all(&before).unwrap();snapshot.sync_all().unwrap();
        }
        println!("NATIVE_WORKER_BOOT_WITNESS_CAPTURED");
        println!("NATIVE_WORKER_CRASH_RESTART_BLOCKED_AND_PRESERVED");
    }
    #[test] fn boot_reset_policy_and_record_recovery(){
        let old=BootSample{uptime:100_000,ticks:100_000_000,freq:1_000_000};
        let earlier=BootSample{uptime:1_000,ticks:1_000_000,freq:old.freq};
        assert!(reset_proven(old,earlier));
        assert!(!reset_proven(old,old));
        assert!(!reset_proven(old,BootSample{ticks:old.ticks,..earlier}));
        assert!(!reset_proven(old,BootSample{uptime:old.uptime,..earlier}));
        assert!(!reset_proven(old,BootSample{freq:2_000_000,..earlier}));
        assert!(!reset_proven(old,BootSample{uptime:old.uptime-1000,ticks:old.ticks-old.freq,..old}));
        assert!(!reset_proven(old,BootSample{uptime:u64::MAX,ticks:u64::MAX,..old}));
        let valid=encode_marker([3u8;16],old);
        assert_eq!(marker_boot(&valid),Some(old));
        assert!(valid.len()<=RECORD_MAX);
        assert!(marker_boot(&valid[..valid.len()-1]).is_none());
        assert!(marker_boot(b"synthetic-worker-v2:00000000000000000000000000000000\n").is_none());
        let sample=boot_sample().unwrap();
        let later=boot_sample().unwrap();
        assert!(!reset_proven(sample,later));
        // Synthetic record only, no live process: exercise the real recovery
        // path with artificial prior counters. This does NOT prove a real reboot.
        let (r,a,b)=setup("worker-reset-policy");
        let (mut c,one)=first(&r,&a);
        c.rename(1,"edit",2,"Reset preserved edit",3).unwrap();
        let fake_old=BootSample{uptime:later.uptime.checked_add(3_600_000).unwrap(),
            ticks:later.ticks.checked_add(later.freq.checked_mul(3600).unwrap()).unwrap(),freq:later.freq};
        let marker=encode_marker([7u8;16],fake_old);
        {let _scope=OwnerScope::enter().unwrap();write_new(&c.root,MARKER,&marker).unwrap();}
        drop(c);
        let mut c=ActiveController::open(&r,false).unwrap();
        assert_eq!(c.current().unwrap(),Some(one.clone()));
        assert_eq!(c.workspace(1).unwrap(),("Reset preserved edit".to_owned(),3));
        ensure_idle(&c.root).unwrap();
        assert_eq!(validate_generation(&r,"one").unwrap(),a);
        assert_eq!(validate_generation(&r,"two").unwrap(),b);
        let mut w=launch(&c,1,Fixture::Exit).unwrap();
        assert_ne!(w.marker,marker);
        assert_eq!(w.wait(Duration::from_secs(5)).unwrap(),Outcome::Exited(82));
        assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
        c.close().unwrap();
        println!("NATIVE_WORKER_BOOT_RESET_POLICY_VERIFIED synthetic_only=true");
    }
    #[test]
    #[ignore="separate owner-authorized real Windows restart verification only"]
    fn post_restart_recovers_live_crash(){
        // Only the exact preceding successful crash fixture selected by the
        // guarded runner. Never accepts a claimed reboot or mocked clock.
        let r=PrivateRoot::open(&crash_path("activation-root-worker-crash")).unwrap();
        let marker=r.path.join("activation").join(MARKER);
        let original=fs::read(crash_path("worker-crash-original-marker.rec")).unwrap();
        assert_eq!(fs::read(&marker).unwrap(),original);
        let old=marker_boot(&original).unwrap();
        let now=boot_sample().unwrap();
        assert!(reset_proven(old,now),"No positive kernel-reset evidence; fixture unchanged, do not clear records");
        assert!(!r.path.join("activation").join(REAPED).exists());
        assert!(!r.path.join("activation").join(PREPARED).exists());
        let a=validate_generation(&r,"one").unwrap();
        let b=validate_generation(&r,"two").unwrap();
        let one={let journal=SelectionJournal::open(&r,false).unwrap();journal.current().unwrap().unwrap()};
        assert_eq!(one.epoch,1);
        assert_eq!(one.generation,"one");
        assert_eq!(one.manifest_sha256,a.manifest_sha256);
        let mut c=ActiveController::open(&r,false).unwrap();
        assert_eq!(c.current().unwrap(),Some(one.clone()));
        assert_eq!(c.workspace(1).unwrap(),("Crash preserved live edit".to_owned(),3));
        ensure_idle(&c.root).unwrap();
        assert_eq!(validate_generation(&r,"one").unwrap(),a);
        assert_eq!(validate_generation(&r,"two").unwrap(),b);
        let mut w=launch(&c,1,Fixture::Exit).unwrap();
        assert_ne!(w.marker,original);
        assert_eq!(w.wait(Duration::from_secs(5)).unwrap(),Outcome::Exited(82));
        assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
        c.close().unwrap();
        println!("NATIVE_WORKER_POST_RESTART_RECOVERY_VERIFIED");
    }
    #[test] fn abrupt_settlement_restarts_from_exact_receipt(){
        const ENV:&str="ACADEMIQ_WORKER_SETTLEMENT_CHILD";
        if let Ok(point)=std::env::var(ENV){
            let r=PrivateRoot::open(&crash_path(&format!("activation-root-worker-settle-{point}"))).unwrap();
            let c=ActiveController::open(&r,false).unwrap();
            let mut w=launch(&c,1,Fixture::Sleep).unwrap();
            w.finish_watchdog().unwrap();
            assert_eq!(w.job.stop().unwrap(),CANCEL_CODE);
            assert_eq!(w.job.active().unwrap(),0);
            assert!(job_pids(&w.job).is_empty());
            w.record_reaped().unwrap();
            if point=="2" {
                let _scope=OwnerScope::enter().unwrap();
                io(fs::remove_file(w.root.path.join(MARKER))).unwrap();
            }
            // Actual exit without Rust Drop, after the durable receipt.
            std::process::exit(if point=="1"{101}else{102});
        }
        for point in ["1","2"] {
            let (r,a,b)=setup(&format!("worker-settle-{point}"));
            let one={let (mut c,one)=first(&r,&a);
                c.rename(1,"edit",2,"Settlement preserved edit",3).unwrap();
                c.close().unwrap();one};
            let log=fs::OpenOptions::new().write(true).create_new(true)
                .open(crash_path(&format!("worker-settlement-{point}.log"))).unwrap();
            let err=log.try_clone().unwrap();
            let mut child=SupervisorChild(std::process::Command::new(std::env::current_exe().unwrap())
                .args(["--exact",&format!("{}::abrupt_settlement_restarts_from_exact_receipt",module_path!().split_once("::").unwrap().1),"--nocapture"])
                .env(ENV,point).stdin(std::process::Stdio::null())
                .stdout(std::process::Stdio::from(log)).stderr(std::process::Stdio::from(err)).spawn().unwrap());
            let start=Instant::now();
            let code=loop{
                if let Some(status)=child.0.try_wait().unwrap(){break status.code();}
                assert!(start.elapsed()<Duration::from_secs(15),"settlement child deadline");
                std::thread::sleep(POLL);
            };
            assert_eq!(code,Some(if point=="1"{101}else{102}));
            let root=r.path.join("activation");
            let proof=fs::read(root.join(REAPED)).unwrap();
            assert!(valid_marker(&proof));
            if point=="1"{assert_eq!(fs::read(root.join(MARKER)).unwrap(),proof);}
            else{assert!(!root.join(MARKER).exists());}
            let mut c=ActiveController::open(&r,false).unwrap();
            assert_eq!(c.current().unwrap(),Some(one.clone()));
            assert_eq!(c.workspace(1).unwrap(),("Settlement preserved edit".to_owned(),3));
            ensure_idle(&c.root).unwrap();
            assert_eq!(validate_generation(&r,"one").unwrap(),a);
            assert_eq!(validate_generation(&r,"two").unwrap(),b);
            let mut next=launch(&c,1,Fixture::Exit).unwrap();
            assert_ne!(next.marker,proof);
            assert_eq!(next.wait(Duration::from_secs(5)).unwrap(),Outcome::Exited(82));
            assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
            c.close().unwrap();
            println!("NATIVE_WORKER_SETTLEMENT_RESTART_VERIFIED point={point}");
        }
    }
    #[test] fn abrupt_prelaunch_restarts_from_barrier(){
        const ENV:&str="ACADEMIQ_WORKER_PREPARE_CHILD";
        if let Ok(point)=std::env::var(ENV){
            let r=PrivateRoot::open(&crash_path(&format!("activation-root-worker-prepare-{point}"))).unwrap();
            let c=ActiveController::open(&r,false).unwrap();
            let _permit=c.begin_work(1).unwrap();
            ensure_idle(&c.root).unwrap();
            prepare_launch(&c.root,&new_marker().unwrap(),point.parse::<u8>().unwrap()).unwrap();
            panic!("expected abrupt exit before process creation");
        }
        for point in ["1","2"] {
            let (r,a,b)=setup(&format!("worker-prepare-{point}"));
            let one={let (mut c,one)=first(&r,&a);
                c.rename(1,"edit",2,"Admission preserved edit",3).unwrap();
                c.close().unwrap();one};
            let log=fs::OpenOptions::new().write(true).create_new(true)
                .open(crash_path(&format!("worker-preparation-{point}.log"))).unwrap();
            let err=log.try_clone().unwrap();
            let mut child=SupervisorChild(std::process::Command::new(std::env::current_exe().unwrap())
                .args(["--exact",&format!("{}::abrupt_prelaunch_restarts_from_barrier",module_path!().split_once("::").unwrap().1),"--nocapture"])
                .env(ENV,point).stdin(std::process::Stdio::null())
                .stdout(std::process::Stdio::from(log)).stderr(std::process::Stdio::from(err)).spawn().unwrap());
            let start=Instant::now();
            let code=loop{
                if let Some(status)=child.0.try_wait().unwrap(){break status.code();}
                assert!(start.elapsed()<Duration::from_secs(15),"preparation child deadline");
                std::thread::sleep(POLL);
            };
            assert_eq!(code,Some(if point=="1"{103}else{104}));
            let root=r.path.join("activation");
            let prep=fs::read(root.join(PREPARED)).unwrap();
            assert!(valid_marker(&prep));
            assert!(!root.join(REAPED).exists());
            if point=="1"{assert!(!root.join(MARKER).exists());}
            else{assert_eq!(fs::read(root.join(MARKER)).unwrap(),prep);}
            let mut c=ActiveController::open(&r,false).unwrap();
            assert_eq!(c.current().unwrap(),Some(one.clone()));
            assert_eq!(c.workspace(1).unwrap(),("Admission preserved edit".to_owned(),3));
            ensure_idle(&c.root).unwrap();
            assert_eq!(validate_generation(&r,"one").unwrap(),a);
            assert_eq!(validate_generation(&r,"two").unwrap(),b);
            let mut next=launch(&c,1,Fixture::Exit).unwrap();
            assert_ne!(next.marker,prep);
            assert_eq!(next.wait(Duration::from_secs(5)).unwrap(),Outcome::Exited(82));
            assert_eq!(c.activate("two",Some(&one),&b,true).unwrap().epoch,2);
            c.close().unwrap();
            println!("NATIVE_WORKER_PRELAUNCH_RESTART_VERIFIED point={point}");
        }
    }
    #[test] fn contradictory_preparation_blocks_restart(){
        for case in ["mismatch","proof","malformed"] {
            let (r,a,_)=setup(&format!("worker-preparation-{case}"));
            let (c,_)=first(&r,&a);
            let marker=new_marker().unwrap();
            let mut prep=marker.clone();
            if case=="mismatch"{let i=MARKER_PREFIX.len();prep[i]=if prep[i]==b'a'{b'b'}else{b'a'};}
            if case=="malformed"{prep.pop();}
            {let _scope=OwnerScope::enter().unwrap();
                write_new(&c.root,PREPARED,&prep).unwrap();
                write_new(&c.root,MARKER,&marker).unwrap();
                if case=="proof"{write_new(&c.root,REAPED,&marker).unwrap();}
            }
            drop(c);
            assert!(matches!(ActiveController::open(&r,false),Err(StoreError::Guard("WORKER_PREPARATION_MISMATCH"))));
            let root=r.path.join("activation");
            assert_eq!(fs::read(root.join(PREPARED)).unwrap(),prep);
            assert_eq!(fs::read(root.join(MARKER)).unwrap(),marker);
            if case=="proof"{assert_eq!(fs::read(root.join(REAPED)).unwrap(),marker);}
            println!("NATIVE_WORKER_PREPARATION_CONTRADICTION_REJECTED case={case}");
        }
    }
    #[test] fn mismatched_reaping_receipt_blocks_restart(){
        let (r,a,_)=setup("worker-receipt-mismatch");
        let (c,_)=first(&r,&a);
        let marker=new_marker().unwrap();
        let mut stale=marker.clone();
        let i=MARKER_PREFIX.len();stale[i]=if stale[i]==b'a'{b'b'}else{b'a'};
        {let _scope=OwnerScope::enter().unwrap();write_new(&c.root,MARKER,&marker).unwrap();
            write_new(&c.root,REAPED,&stale).unwrap();}
        drop(c);
        assert!(matches!(ActiveController::open(&r,false),Err(StoreError::Guard("WORKER_RECEIPT_MISMATCH"))));
        assert_eq!(fs::read(r.path.join("activation").join(MARKER)).unwrap(),marker);
        assert_eq!(fs::read(r.path.join("activation").join(REAPED)).unwrap(),stale);
        println!("NATIVE_WORKER_MISMATCHED_RECEIPT_REJECTED");
    }
    #[test] fn uncertain_restart_blocks_without_guess(){
        let (r,a,b)=setup("worker-marker");let (mut c,one)=first(&r,&a);
        {let _scope=OwnerScope::enter().unwrap();write_new(&c.root,MARKER,b"synthetic-worker-v1\n").unwrap();}
        assert!(matches!(c.activate("two",Some(&one),&b,true),Err(StoreError::Guard("WORKER_RECONCILE_REQUIRED"))));
        drop(c);
        assert!(matches!(ActiveController::open(&r,false),Err(StoreError::Guard("WORKER_RECONCILE_REQUIRED"))));
        assert!(r.path.join("activation").join(MARKER).is_file());
        println!("NATIVE_WORKER_UNCERTAIN_RESTART_BLOCKED");
    }
}
