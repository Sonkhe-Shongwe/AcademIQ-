// Isolated synthetic Windows target supervisor. No token manipulation or system settings.
using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text.RegularExpressions;
using System.Threading;
using System.Collections.Generic;
using System.Globalization;
internal static class OuterJob {
 const long Ceiling=350000000, Reserve=500000000;
 const uint Flags=0x2208; // KILL_ON_JOB_CLOSE | JOB_MEMORY | ACTIVE_PROCESS
 const string NodeHash="ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c";
 [StructLayout(LayoutKind.Sequential)] struct Basic {public long processTime,jobTime;public uint flags;public UIntPtr minWorking,maxWorking;public uint activeLimit;public UIntPtr affinity;public uint priority,scheduling;}
 [StructLayout(LayoutKind.Sequential)] struct Io {public ulong read,write,other,readBytes,writeBytes,otherBytes;}
 [StructLayout(LayoutKind.Sequential)] struct Extended {public Basic basic;public Io io;public UIntPtr processLimit,jobLimit,peakProcess,peakJob;}
 [StructLayout(LayoutKind.Sequential)] struct Accounting {public long user,kernel,periodUser,periodKernel;public uint faults,total,active,limitTerminations;}
 [StructLayout(LayoutKind.Sequential)] struct Memory {public uint size,load;public ulong total,available,pageTotal,pageAvailable,virtualTotal,virtualAvailable,extended;}
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Startup {public uint size;public string reserved,desktop,title;public uint x,y,xSize,ySize,xChars,yChars,fill,flags;public ushort show,reserved2;public IntPtr reservedPtr,stdin,stdout,stderr;}
 [StructLayout(LayoutKind.Sequential)] struct Created {public IntPtr process,thread;public uint pid,tid;}
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr attr,string name);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int kind,ref Extended info,uint length);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool QueryInformationJobObject(IntPtr job,int kind,out Extended info,uint length,IntPtr returned);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool QueryInformationJobObject(IntPtr job,int kind,out Accounting info,uint length,IntPtr returned);
 [DllImport("kernel32.dll",EntryPoint="QueryInformationJobObject",SetLastError=true)] static extern bool QueryJobList(IntPtr job,int kind,IntPtr info,uint length,out uint returned);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool QueryFullProcessImageName(IntPtr h,uint flags,StringBuilder name,ref uint size);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr p);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool TerminateJobObject(IntPtr job,uint code);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool TerminateProcess(IntPtr p,uint code);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool IsProcessInJob(IntPtr p,IntPtr job,out bool result);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool CreateProcessW(string app,StringBuilder cmd,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string cwd,ref Startup start,out Created result);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint WaitForSingleObject(IntPtr h,uint ms);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetExitCodeProcess(IntPtr h,out uint code);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool CloseHandle(IntPtr h);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GlobalMemoryStatusEx(ref Memory m);
 static void Need(bool ok,string code){if(!ok)throw new InvalidOperationException(code);}
 static void Save(string p,string value){using(var f=new FileStream(p,FileMode.CreateNew,FileAccess.Write,FileShare.None)){var b=Encoding.ASCII.GetBytes(value);f.Write(b,0,b.Length);f.Flush(true);}}
 static void Beat(string dir,string value){string p=Path.Combine(dir,"outer.ready.json"),n=p+".next";Save(n,value);if(File.Exists(p))File.Replace(n,p,null);else File.Move(n,p);}
 static long Available(){var m=new Memory();m.size=(uint)Marshal.SizeOf(typeof(Memory));Need(GlobalMemoryStatusEx(ref m),"RESERVE_QUERY");return checked((long)m.available);}
 static string B(bool v){return v?"true":"false";}
 static long Now(){return (long)(DateTime.UtcNow-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;}
 static string Hash(string p){var f=new FileInfo(p);Need(f.Exists&&f.Length>0&&f.Length<=128*1024*1024&&(f.Attributes&FileAttributes.ReparsePoint)==0,"BINARY_PATH");using(var h=SHA256.Create())using(var s=File.OpenRead(p))return BitConverter.ToString(h.ComputeHash(s)).Replace("-","").ToLowerInvariant();}
 static long AlignedCap(long bytes){long page=Environment.SystemPageSize;Need(bytes>0&&page>0,"JOB_BUDGET");long cap=bytes/page*page;Need(cap>0&&cap<=bytes,"JOB_BUDGET");return cap;}
 static void Limit(IntPtr job,long bytes){Need(bytes==AlignedCap(bytes),"JOB_BUDGET");var e=new Extended();e.basic.flags=Flags;e.basic.activeLimit=8;e.jobLimit=(UIntPtr)(ulong)bytes;uint size=(uint)Marshal.SizeOf(typeof(Extended));Need(SetInformationJobObject(job,9,ref e,size),"JOB_LIMIT");Extended q;Need(QueryInformationJobObject(job,9,out q,size,IntPtr.Zero)&&q.basic.flags==Flags&&q.basic.activeLimit==8&&q.jobLimit.ToUInt64()==(ulong)bytes,"JOB_READBACK");}
 static Accounting Account(IntPtr job){Accounting a;Need(QueryInformationJobObject(job,1,out a,(uint)Marshal.SizeOf(typeof(Accounting)),IntPtr.Zero),"JOB_ACCOUNT");return a;}
 static long Peak(IntPtr job){Extended e;Need(QueryInformationJobObject(job,9,out e,(uint)Marshal.SizeOf(typeof(Extended)),IntPtr.Zero),"JOB_PEAK");return checked((long)e.peakJob.ToUInt64());}
 static IntPtr EnvBlock(string dir){var e=new System.Collections.Generic.SortedDictionary<string,string>(StringComparer.OrdinalIgnoreCase);string win=Environment.GetFolderPath(Environment.SpecialFolder.Windows);e["SystemRoot"]=win;e["WINDIR"]=win;e["PATH"]=Path.Combine(win,"System32");e["TEMP"]=e["TMP"]=Path.Combine(dir,"tmp");e["USERPROFILE"]=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);e["TZ"]="UTC";var b=new StringBuilder();foreach(var p in e)b.Append(p.Key+"="+p.Value+'\0');b.Append('\0');return Marshal.StringToHGlobalUni(b.ToString());}
 // Never request the elevated parent's full query or VM rights. Keep a
 // query/synchronize handle to the exact PID for its entire admitted lifetime.
 [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr OpenProcess(uint access,bool inherit,uint pid);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint GetProcessId(IntPtr h);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool ProcessIdToSessionId(uint pid,out uint session);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetProcessTimes(IntPtr h,out long born,out long exit,out long kernel,out long user);
 [StructLayout(LayoutKind.Sequential)] struct Counters {public uint size,faults;public UIntPtr peakWorking,working,peakPaged,paged,peakNonPaged,nonPaged,pagefile,peakPagefile,privateBytes;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool K32GetProcessMemoryInfo(IntPtr h,ref Counters c,uint size);
 sealed class NativeFailure:Exception {internal readonly int Code;internal NativeFailure(string reason,int code):base(reason){Code=code;}}
 static void Native(bool ok,string code){if(!ok)throw new NativeFailure(code,Marshal.GetLastWin32Error());}
 sealed class ExternalProcess:IDisposable {
  readonly IntPtr handle; readonly uint pid,session; readonly long born;
  internal IntPtr Handle {get{return handle;}}
  internal ExternalProcess(uint p,uint s,long expectedBorn){
   pid=p;session=s;handle=OpenProcess(0x00101000,false,pid);
   Native(handle!=IntPtr.Zero,"EXTERNAL_OPEN");
   try{long e,k,u,b;Native(GetProcessTimes(handle,out b,out e,out k,out u),"EXTERNAL_TIME");born=b;
    Need(born>0&&(expectedBorn==0||born==expectedBorn),"EXTERNAL_BORN");
    Live();
   }catch{CloseHandle(handle);throw;}
  }
  void Live(){uint w=WaitForSingleObject(handle,0);if(w==0xffffffff)throw new NativeFailure("EXTERNAL_WAIT",Marshal.GetLastWin32Error());Need(w==258&&GetProcessId(handle)==pid,"EXTERNAL_IDENTITY");
   uint s;Native(ProcessIdToSessionId(pid,out s),"EXTERNAL_SESSION");Need(s==session,"EXTERNAL_SESSION");
   long b,e,k,u;Native(GetProcessTimes(handle,out b,out e,out k,out u),"EXTERNAL_TIME");Need(b==born,"EXTERNAL_BORN");
  }
  internal long Sample(){Live();var c=new Counters();c.size=(uint)Marshal.SizeOf(typeof(Counters));Native(K32GetProcessMemoryInfo(handle,ref c,c.size),"EXTERNAL_MEMORY");long bytes=checked((long)c.privateBytes.ToUInt64());Need(bytes>0,"EXTERNAL_MEMORY");Live();return bytes;}
  public void Dispose(){CloseHandle(handle);}
 }
 // Attribution is diagnostic only. No identity or helper classification admits work.
 // A bounded snapshot can miss short-lived members. The cumulative job count remains authoritative.
 sealed class Attribution {
  const int ListCap=16, HistoryCap=24;
  sealed class Member {internal uint Pid;internal long Born,First,Last;internal string Image;}
  readonly List<Member> members=new List<Member>(HistoryCap);
  readonly string dir,system32;
  readonly StringBuilder image=new StringBuilder(32768);
  int snapshots,listErrors,identityErrors,overflow;
  long failedSample,failedJob,failedExternal,failedReserve;
  uint failedTotal,failedActive,failedTerminations;
  int failedMask;
  internal Attribution(string root){dir=root;system32=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"System32");}
  static bool Same(string a,string b){return String.Equals(a,b,StringComparison.OrdinalIgnoreCase);}
  string Classify(string p){
   if(Same(p,Path.Combine(dir,"node.exe")))return "HOST_IMAGE";
   if(Same(p,Path.Combine(dir,"AcademIQ.Observer.exe")))return "OBSERVER_IMAGE";
   if(Same(p,Path.Combine(dir,"v16_custody_worker.exe")))return "CUSTODY_IMAGE";
   if(Same(p,Path.Combine(dir,"ane_journal_worker.exe")))return "JOURNAL_IMAGE";
   if(Same(p,Path.Combine(dir,"AcademIQ.ANE.exe")))return "PRESENTER_IMAGE";
   if(Same(p,Path.Combine(system32,"conhost.exe")))return "SYSTEM_CONHOST_CANDIDATE";
   if(Same(p,Path.Combine(system32,"OpenConsole.exe")))return "SYSTEM_OPENCONSOLE_CANDIDATE";
   return "UNKNOWN_IMAGE";
  }
  internal void Observe(IntPtr job,long sample){
   IntPtr buffer=IntPtr.Zero;
   try{
    int size=8+ListCap*IntPtr.Size;buffer=Marshal.AllocHGlobal(size);uint returned;
    if(!QueryJobList(job,3,buffer,(uint)size,out returned)){listErrors++;return;}
    int assigned=Marshal.ReadInt32(buffer),listed=Marshal.ReadInt32(buffer,4);
    if(assigned<0||listed<0||assigned!=listed||listed>ListCap||returned<(uint)(8+listed*IntPtr.Size)||returned>(uint)size){listErrors++;return;}
    snapshots++;
    for(int i=0;i<listed;i++){
     long raw=Marshal.ReadIntPtr(buffer,8+i*IntPtr.Size).ToInt64();
     if(raw<1||raw>UInt32.MaxValue){identityErrors++;continue;}
     uint pid=(uint)raw;IntPtr ph=OpenProcess(0x00101000,false,pid);
     if(ph==IntPtr.Zero){identityErrors++;continue;}
     try{
      long born,exit,k,u;bool inside;
      if(GetProcessId(ph)!=pid||!GetProcessTimes(ph,out born,out exit,out k,out u)||born<=0||!IsProcessInJob(ph,job,out inside)||!inside){identityErrors++;continue;}
      Member found=null;foreach(var m in members)if(m.Pid==pid&&m.Born==born){found=m;break;}
      if(found!=null){found.Last=sample;continue;}
      if(members.Count>=HistoryCap){overflow++;continue;}
      image.Length=0;uint n=(uint)image.Capacity;
      string kind=QueryFullProcessImageName(ph,0,image,ref n)?Classify(image.ToString()):"UNREADABLE_IMAGE";
      if(kind=="UNREADABLE_IMAGE")identityErrors++;
      members.Add(new Member{Pid=pid,Born=born,First=sample,Last=sample,Image=kind});
     }finally{CloseHandle(ph);}
    }
   }catch{listErrors++;}
   finally{if(buffer!=IntPtr.Zero)Marshal.FreeHGlobal(buffer);}
  }
  internal void Violation(int mask,long sample,long job,long external,long available,Accounting a){
   if(failedMask!=0)return;
   failedMask=mask;failedSample=sample;failedJob=job;failedExternal=external;failedReserve=available;
   failedTotal=a.total;failedActive=a.active;failedTerminations=a.limitTerminations;
  }
  static string N(long v){return v.ToString(CultureInfo.InvariantCulture);}
  internal string Report(string nonce,uint host,Accounting final){
   var b=new StringBuilder(4096);
   b.Append("{\"version\":1,\"nonce\":\"").Append(nonce).Append("\",\"hostPid\":").Append(N(host))
    .Append(",\"finalTotal\":").Append(N(final.total)).Append(",\"finalActive\":").Append(N(final.active))
    .Append(",\"snapshots\":").Append(N(snapshots)).Append(",\"listErrors\":").Append(N(listErrors))
    .Append(",\"identityErrors\":").Append(N(identityErrors)).Append(",\"overflow\":").Append(N(overflow))
    .Append(",\"firstViolation\":");
   if(failedMask==0)b.Append("null");
   else b.Append("{\"mask\":").Append(N(failedMask)).Append(",\"sample\":").Append(N(failedSample))
    .Append(",\"jobPeakBytes\":").Append(N(failedJob)).Append(",\"externalPeakBytes\":").Append(N(failedExternal))
    .Append(",\"reserveBytes\":").Append(N(failedReserve)).Append(",\"total\":").Append(N(failedTotal))
    .Append(",\"active\":").Append(N(failedActive)).Append(",\"limitTerminations\":").Append(N(failedTerminations)).Append("}");
   b.Append(",\"members\":[");
   for(int i=0;i<members.Count;i++){var m=members[i];if(i>0)b.Append(",");
    // Exact identity is retained locally; no raw image paths or tokens.
    b.Append("{\"pid\":").Append(N(m.Pid)).Append(",\"born\":\"").Append(N(m.Born)).Append("\",\"first\":").Append(N(m.First))
     .Append(",\"last\":").Append(N(m.Last)).Append(",\"image\":\"").Append(m.Image).Append("\"}");}
   return b.Append("]}").ToString();
  }
 }
 static int ViolationMask(long job,long external,long available,Accounting a){
  return (job+external>Ceiling?1:0)|(available<Reserve?2:0)|(a.limitTerminations!=0?4:0)|(a.total>9?8:0)|(a.active>8?16:0);
 }
 static long External(ExternalProcess parent,ExternalProcess self){long p=parent.Sample(),s=self.Sample();Need(p<=150000000&&s<=50000000,"EXTERNAL_BUDGET");return checked(p+s);}
 internal static int Run(string[] a){
  string dir=null,nonce=null,reason="PREFLIGHT",stage="ARGUMENTS",errorType="NONE";int nativeError=0,hresult=0;IntPtr job=IntPtr.Zero;Created child=new Created();bool claimed=false,assigned=false,resumed=false,limited=false,forced=false,hostExited=false;uint hostCode=999;long samples=0,jobPeak=0,externalPeak=0,min=long.MaxValue;Accounting count=new Accounting();Attribution attribution=null;
  try{
   Need(a.Length==6&&a[0]=="--outer"&&Regex.IsMatch(a[1],@"\A[0-9a-f]{32}\z"),"ARGUMENTS");nonce=a[1];int session=int.Parse(a[2]),parentPid=int.Parse(a[3]);long parentBorn=long.Parse(a[4]);string sid=a[5];Need(session>0&&parentPid>0&&parentBorn>0&&Regex.IsMatch(sid,@"\AS-1-5-21-(?:[0-9]+-){3}[0-9]+\z"),"CLAIM");
   dir=AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);Need(new DirectoryInfo(dir).Name=="windows-attempt"&&new DirectoryInfo(dir).Parent.Name=="p4-ane-0434"&&new DirectoryInfo(dir).Parent.Parent.Name==".academiq-local","WORKSPACE");
   Need(File.ReadAllText(Path.Combine(dir,"outer.claim"),Encoding.ASCII)==String.Join(" ",a,1,5),"CLAIM");
   using(var me=Process.GetCurrentProcess()){
    stage="TOKEN";using(var self=new ExternalProcess((uint)me.Id,(uint)session,0)){
    Need(me.SessionId==session&&Environment.UserInteractive&&ProcessObserver.EligibleSid(self.Handle)==sid,"LIMITED_TOKEN");limited=true;
    stage="NODE_PIN";
    string node=Path.Combine(dir,"node.exe"),entry=Path.Combine(dir,"source","research","probes","p4_ane_full_platform","target_entry.cjs");Need(Hash(node)==NodeHash&&File.Exists(entry),"NODE_PIN");
    Save(Path.Combine(dir,"outer.entry"),nonce+" "+me.Id);claimed=true; // exclusive attempt claim
    stage="PARENT_OPEN";using(var parent=new ExternalProcess((uint)parentPid,(uint)session,parentBorn)){
    stage="PARENT_HANDSHAKE";
    var watch=Stopwatch.StartNew();while(!File.Exists(Path.Combine(dir,"parent.ready"))){Need(watch.ElapsedMilliseconds<5000,"PARENT_READY");External(parent,self);Thread.Sleep(50);}
    Need(File.ReadAllText(Path.Combine(dir,"parent.ready"),Encoding.ASCII)==nonce+" "+me.Id,"PARENT_READY");
    stage="JOB_SETUP";attribution=new Attribution(dir);externalPeak=External(parent,self);Need(Available()>=Reserve,"RESERVE");job=CreateJobObject(IntPtr.Zero,ProcessObserver.JobName(nonce));int jobError=Marshal.GetLastWin32Error();Need(job!=IntPtr.Zero&&jobError!=183,"JOB_CREATE");Limit(job,AlignedCap(Ceiling-externalPeak));
    stage="HOST_CREATE";var si=new Startup();si.size=(uint)Marshal.SizeOf(typeof(Startup));IntPtr env=EnvBlock(dir);
    // CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT | DETACHED_PROCESS; never request job breakaway.
    try{Need(CreateProcessW(node,new StringBuilder("\""+node+"\" \""+entry+"\" "+nonce),IntPtr.Zero,IntPtr.Zero,false,0x0000040c,env,dir,ref si,out child),"HOST_CREATE");}finally{Marshal.FreeHGlobal(env);}
    stage="HOST_ASSIGN";Need(AssignProcessToJobObject(job,child.process),"JOB_ASSIGN");bool inJob;Need(IsProcessInJob(child.process,job,out inJob)&&inJob,"JOB_MEMBERSHIP");assigned=true;
    long cap=AlignedCap(Ceiling-externalPeak);
    stage="HOST_OBSERVE";while(true){
     Need(watch.ElapsedMilliseconds<115000&&!File.Exists(Path.Combine(dir,"stop.request")),"OUTER_STOP");long outside=External(parent,self);externalPeak=Math.Max(externalPeak,outside);long available=Available();min=Math.Min(min,available);jobPeak=Math.Max(jobPeak,Peak(job));count=Account(job);samples++;
     int violation=ViolationMask(jobPeak,externalPeak,available,count);
     if(violation!=0)attribution.Violation(violation,samples,jobPeak,externalPeak,available,count);
     // Do not delay termination to inspect members on a memory/reserve/limit fault.
     if((violation&7)==0)attribution.Observe(job,samples);
     Need(violation==0,"RESOURCE_OR_JOB");
     long nextCap=AlignedCap(Ceiling-externalPeak);if(nextCap<cap){cap=nextCap;Limit(job,cap);}
     uint status=WaitForSingleObject(child.process,0);Need(status==0||status==258,"HOST_WAIT");
     if(status==0){hostExited=true;Need(GetExitCodeProcess(child.process,out hostCode),"HOST_CODE");if(count.active==0)break;}
     else if(!resumed){Beat(dir,"{\"nonce\":\""+nonce+"\",\"hostPid\":"+child.pid+",\"sequence\":"+samples+",\"at\":"+Now()+",\"jobPeakBytes\":"+jobPeak+",\"externalPeakBytes\":"+externalPeak+",\"reserveBytes\":"+available+"}");Need(ResumeThread(child.thread)==1,"HOST_RESUME");resumed=true;}
     else Beat(dir,"{\"nonce\":\""+nonce+"\",\"hostPid\":"+child.pid+",\"sequence\":"+samples+",\"at\":"+Now()+",\"jobPeakBytes\":"+jobPeak+",\"externalPeakBytes\":"+externalPeak+",\"reserveBytes\":"+available+"}");
     Thread.Sleep(100);
    }
    Need(hostCode==0&&count.total==9&&count.active==0&&count.limitTerminations==0,"HOST_SETTLEMENT");reason="NONE";
   }}}
  }catch(Exception e){reason=Regex.IsMatch(e.Message,@"\A[A-Z_]{1,64}\z")?e.Message:"OUTER_EXCEPTION";errorType=e.GetType().Name;hresult=e.HResult;var n=e as NativeFailure;if(n!=null)nativeError=n.Code;}
  finally{
   if(reason!="NONE"&&child.process!=IntPtr.Zero){forced=true;try{if(assigned)TerminateJobObject(job,1);else TerminateProcess(child.process,1);hostExited=WaitForSingleObject(child.process,5000)==0;if(hostExited)GetExitCodeProcess(child.process,out hostCode);if(assigned){var stop=Stopwatch.StartNew();do{count=Account(job);if(count.active==0)break;Thread.Sleep(50);}while(stop.ElapsedMilliseconds<5000);}}catch{}}
   if(child.thread!=IntPtr.Zero)CloseHandle(child.thread);if(child.process!=IntPtr.Zero)CloseHandle(child.process);if(job!=IntPtr.Zero)CloseHandle(job);
  }
  bool pass=reason=="NONE"&&assigned&&resumed&&limited&&hostExited&&hostCode==0&&count.active==0&&count.total==9&&count.limitTerminations==0&&!forced;
  if(claimed&&dir!=null&&nonce!=null)try{Save(Path.Combine(dir,"outer.receipt.json"),"{\"status\":\""+(pass?"OUTER_COMPLETE":"STOP")+"\",\"reason\":\""+reason+"\",\"nonce\":\""+nonce+"\",\"hostPid\":"+child.pid+",\"hostExitObserved\":"+B(hostExited)+",\"hostExitCode\":"+hostCode+",\"forced\":"+B(forced)+",\"assignedBeforeResume\":"+B(assigned&&resumed)+",\"limitedToken\":"+B(limited)+",\"totalProcesses\":"+count.total+",\"activeProcesses\":"+count.active+",\"limitTerminations\":"+count.limitTerminations+",\"samples\":"+samples+",\"jobPeakBytes\":"+jobPeak+",\"externalPeakBytes\":"+externalPeak+",\"minimumReserveBytes\":"+(samples>0?min:0)+(pass?"":",\"failureStage\":\""+stage+"\",\"errorType\":\""+errorType+"\",\"hresult\":"+hresult+",\"nativeError\":"+nativeError)+"}");}catch{pass=false;}
  // Separate sidecar, no change to the existing receipt or acceptance contract.
  if(claimed&&dir!=null&&nonce!=null&&attribution!=null)try{Save(Path.Combine(dir,"outer.attribution.json"),attribution.Report(nonce,child.pid,count));}catch{}
  return pass?0:1;
 }
}
