"""Windows-only bounded owned build subprocesses. No global configuration."""
import ctypes as C
from ctypes import wintypes as W
import json, mmap, os, subprocess, time
from pathlib import Path

class Basic(C.Structure):
    _fields_=[("processTime",C.c_longlong),("jobTime",C.c_longlong),("flags",W.DWORD),
              ("minWorking",C.c_size_t),("maxWorking",C.c_size_t),("activeLimit",W.DWORD),
              ("affinity",C.c_size_t),("priority",W.DWORD),("scheduling",W.DWORD)]
class Io(C.Structure):
    _fields_=[(k,C.c_ulonglong) for k in ("read","write","other","readBytes","writeBytes","otherBytes")]
class Limits(C.Structure):
    _fields_=[("basic",Basic),("io",Io),("processLimit",C.c_size_t),("jobLimit",C.c_size_t),
              ("peakProcess",C.c_size_t),("peakJob",C.c_size_t)]
class Accounting(C.Structure):
    _fields_=[(k,C.c_longlong) for k in ("user","kernel","periodUser","periodKernel")]+[(k,W.DWORD) for k in ("faults","total","active","limitTerminations")]
class Memory(C.Structure):
    _fields_=[("size",W.DWORD),("load",W.DWORD)]+[(k,C.c_ulonglong) for k in ("total","available","pageTotal","pageAvailable","virtualTotal","virtualAvailable","extended")]
def need(ok,code):
    if not ok: raise RuntimeError(code)
def api():
    k=C.WinDLL("kernel32",use_last_error=True)
    for name,args,result in [
        ("CreateJobObjectW",[C.c_void_p,W.LPCWSTR],W.HANDLE),
        ("SetInformationJobObject",[W.HANDLE,C.c_int,C.c_void_p,W.DWORD],W.BOOL),
        ("QueryInformationJobObject",[W.HANDLE,C.c_int,C.c_void_p,W.DWORD,C.c_void_p],W.BOOL),
        ("AssignProcessToJobObject",[W.HANDLE,W.HANDLE],W.BOOL),
        ("TerminateJobObject",[W.HANDLE,W.UINT],W.BOOL),
        ("TerminateProcess",[W.HANDLE,W.UINT],W.BOOL),
        ("ResumeThread",[W.HANDLE],W.DWORD),
        ("WaitForSingleObject",[W.HANDLE,W.DWORD],W.DWORD),
        ("GetExitCodeProcess",[W.HANDLE,C.POINTER(W.DWORD)],W.BOOL),
        ("CloseHandle",[W.HANDLE],W.BOOL),
        ("GlobalMemoryStatusEx",[C.POINTER(Memory)],W.BOOL)]:
        f=getattr(k,name);f.argtypes=args;f.restype=result
    return k
def reserve(k):
    m=Memory();m.size=C.sizeof(m);need(k.GlobalMemoryStatusEx(C.byref(m)),"MEMORY_QUERY")
    return int(m.available)
def query(k,job,kind,typ):
    x=typ();need(k.QueryInformationJobObject(job,kind,C.byref(x),C.sizeof(x),None),"BUILD_JOB_QUERY")
    return x
def aligned_job_cap(cap,page_size):
    need(type(cap) is int and type(page_size) is int and cap>0 and page_size>0,"BUILD_JOB_ALIGNMENT")
    aligned=cap//page_size*page_size
    need(0<aligned<=cap,"BUILD_JOB_ALIGNMENT")
    return aligned
def run_owned(args,cwd,env,log,seconds,cap=1000000000):
    # Proposed build-only ceiling. Target retains separate 350 MB total.
    import _winapi, msvcrt
    need(os.name=="nt" and 1<=seconds<=900 and 1<=cap<=1000000000,"BUILD_JOB_PROFILE")
    requested=cap;page_size=mmap.PAGESIZE;cap=aligned_job_cap(requested,page_size)
    k=api();job=k.CreateJobObjectW(None,None);need(job,"BUILD_JOB_CREATE")
    hp=ht=None;assigned=False;settled=False;sample={};failure=None;cleanup={};start=time.monotonic()
    try:
        lim=Limits();lim.basic.flags=0x2208;lim.basic.activeLimit=16;lim.jobLimit=cap
        need(k.SetInformationJobObject(job,9,C.byref(lim),C.sizeof(lim)),"BUILD_JOB_LIMIT")
        q=query(k,job,9,Limits);need(q.basic.flags==0x2208 and q.basic.activeLimit==16 and q.jobLimit==cap,"BUILD_JOB_READBACK")
        sample={"availableBytes":reserve(k),"effectiveJobBytes":cap,"requestedJobBytes":requested,"pageSize":page_size}
        need(sample["availableBytes"]>=500000000,"BUILD_RESERVE")
        with open(log,"xb") as out,open(os.devnull,"rb") as inp:
            handles=[msvcrt.get_osfhandle(inp.fileno()),msvcrt.get_osfhandle(out.fileno())]
            si=subprocess.STARTUPINFO();si.dwFlags|=subprocess.STARTF_USESTDHANDLES
            si.hStdInput,si.hStdOutput,si.hStdError=handles[0],handles[1],handles[1]
            si.lpAttributeList={"handle_list":handles}
            for h in handles: os.set_handle_inheritable(h,True)
            try:
                hp,ht,pid,tid=_winapi.CreateProcess(str(args[0]),subprocess.list2cmdline([str(x) for x in args]),None,None,True,0x08000404,env,str(cwd),si)
            finally:
                for h in handles: os.set_handle_inheritable(h,False)
            need(k.AssignProcessToJobObject(job,hp),"BUILD_JOB_ASSIGN");assigned=True
            need(k.ResumeThread(ht)==1,"BUILD_JOB_RESUME")
            start=time.monotonic();minimum=2**63-1;peak=0;samples=0
            while True:
                need(time.monotonic()-start<seconds,"BUILD_DEADLINE")
                avail=reserve(k);minimum=min(minimum,avail);samples+=1
                ac=query(k,job,1,Accounting);peak=max(peak,query(k,job,9,Limits).peakJob)
                sample.update(availableBytes=avail,minimumReserveBytes=minimum,peakJobBytes=peak,activeProcesses=int(ac.active),totalProcesses=int(ac.total),reportedTerminations=int(ac.limitTerminations),samples=samples,elapsedMs=int((time.monotonic()-start)*1000))
                need(avail>=500000000,"BUILD_RESERVE_SAMPLE")
                need(peak<=cap,"BUILD_JOB_PEAK")
                need(ac.limitTerminations==0,"BUILD_JOB_TERMINATIONS")
                state=k.WaitForSingleObject(hp,0);need(state in (0,258),"BUILD_WAIT")
                if state==0 and ac.active==0: break
                time.sleep(.1)
            code=W.DWORD();need(k.GetExitCodeProcess(hp,C.byref(code)),"BUILD_EXIT_QUERY")
            settled=True
            need(code.value==0,"BUILD_CHILD_FAILED")
            return {"exitCode":int(code.value),"assignedBeforeResume":True,"activeProcesses":int(ac.active),"totalProcesses":int(ac.total),"samples":samples,"peakJobBytes":int(peak),"minimumReserveBytes":int(minimum),"requestedJobBytes":requested,"effectiveJobBytes":cap,"pageSize":page_size}
    except BaseException as e:
        failure=str(e) if isinstance(e,RuntimeError) else type(e).__name__
        raise
    finally:
        try:
            if hp is not None and not settled:
                cleanup["terminationRequested"]=bool(k.TerminateJobObject(job,1) if assigned else k.TerminateProcess(hp,1))
                end=time.monotonic()+5
                while True:
                    cleanup["leaderExited"]=k.WaitForSingleObject(hp,0)==0
                    cleanup["activeProcesses"]=int(query(k,job,1,Accounting).active)
                    if cleanup["leaderExited"] and cleanup["activeProcesses"]==0:break
                    if time.monotonic()>=end:break
                    time.sleep(.1)
            elif settled:
                cleanup.update(leaderExited=True,activeProcesses=0,terminationRequested=False)
            else:
                cleanup.update(leaderExited=None,activeProcesses=int(query(k,job,1,Accounting).active),terminationRequested=False)
        finally:
            if ht is not None:k.CloseHandle(ht)
            if hp is not None:k.CloseHandle(hp)
            cleanup["jobHandleClosed"]=bool(k.CloseHandle(job))
            receipt={"status":"STOP" if failure or not cleanup["jobHandleClosed"] else "COMPLETE","reason":failure or (None if cleanup["jobHandleClosed"] else "BUILD_JOB_CLOSE"),"sample":sample,"cleanup":cleanup}
            with open(str(log)+".job.json","x",encoding="utf-8") as f:
                json.dump(receipt,f,sort_keys=True);f.flush();os.fsync(f.fileno())
        need(cleanup["jobHandleClosed"],"BUILD_JOB_CLOSE")
