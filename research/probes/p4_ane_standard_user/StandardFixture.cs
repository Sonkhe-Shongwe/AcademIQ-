// EV-0396: bounded Windows-only synthetic presenter compatibility fixture.
// No token changes, token duplication, impersonation, registration or startup effects.
using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;
using System.Security.Principal;
using System.Security.Cryptography;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

internal static class StandardFixture {
 const string BinaryHash="9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8";
 const long Ceiling=350000000,ReserveLimit=500000000,HostLimit=50000000;
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool OpenProcessToken(IntPtr p,uint access,out IntPtr token);
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool GetTokenInformation(IntPtr token,int kind,IntPtr data,int length,out int needed);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool CloseHandle(IntPtr handle);
 [StructLayout(LayoutKind.Sequential)] struct Memory {public uint length,load;public ulong total,available,pageTotal,pageAvailable,virtualTotal,virtualAvailable,extended;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GlobalMemoryStatusEx(ref Memory m);
 sealed class Context {internal bool Admin,Elevated,UIAccess;internal int Type,Integrity;internal string Sid;}
 static void Require(bool condition,string code){if(!condition)throw new InvalidOperationException(code);}
 static string Hash(string p){using(var s=File.OpenRead(p))using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(s)).Replace("-","").ToLowerInvariant();}
 static string B(bool v){return v?"true":"false";}
 static IntPtr Info(IntPtr t,int kind){
  int n;GetTokenInformation(t,kind,IntPtr.Zero,0,out n);
  Require(n>0&&n<=65536,"TOKEN_SIZE");IntPtr p=Marshal.AllocHGlobal(n);
  if(!GetTokenInformation(t,kind,p,n,out n)){Marshal.FreeHGlobal(p);throw new InvalidOperationException("TOKEN_QUERY");}return p;
 }
 static int Number(IntPtr t,int kind){IntPtr p=Info(t,kind);try{return Marshal.ReadInt32(p);}finally{Marshal.FreeHGlobal(p);}}
 static Context Token(Process p){
  IntPtr t;Require(OpenProcessToken(p.Handle,8,out t),"TOKEN_OPEN"); // TOKEN_QUERY only
  try{
   IntPtr user=Info(t,1),il=IntPtr.Zero,groups=IntPtr.Zero;
   try{
    il=Info(t,25);groups=Info(t,2);
    string sid=new SecurityIdentifier(Marshal.ReadIntPtr(user)).Value;
    string integritySid=new SecurityIdentifier(Marshal.ReadIntPtr(il)).Value;
    int integrity=int.Parse(integritySid.Substring(integritySid.LastIndexOf('-')+1),CultureInfo.InvariantCulture);
    int count=Marshal.ReadInt32(groups);Require(IntPtr.Size==8&&count>=0&&count<=1024,"TOKEN_GROUPS");
    bool admin=false;
    for(int i=0;i<count;i++){
     IntPtr item=IntPtr.Add(groups,8+16*i);
     string groupSid=new SecurityIdentifier(Marshal.ReadIntPtr(item)).Value;
     int flags=Marshal.ReadInt32(item,8);
     if(groupSid=="S-1-5-32-544"&&(flags&4)!=0&&(flags&16)==0)admin=true;
    }
    return new Context{Admin=admin,Elevated=Number(t,20)!=0,Type=Number(t,18),Integrity=integrity,UIAccess=Number(t,26)!=0,Sid=sid};
   }finally{Marshal.FreeHGlobal(user);if(il!=IntPtr.Zero)Marshal.FreeHGlobal(il);if(groups!=IntPtr.Zero)Marshal.FreeHGlobal(groups);}
  }finally{CloseHandle(t);}
 }
 static bool Eligible(Context t,string sid){return t!=null&&!t.Admin&&!t.Elevated&&!t.UIAccess&&(t.Type==1||t.Type==3)&&t.Integrity==8192&&t.Sid==sid;}
 static void Save(string p,string value){
  using(var f=new FileStream(p,FileMode.CreateNew,FileAccess.Write,FileShare.None)){byte[] b=Encoding.ASCII.GetBytes(value);f.Write(b,0,b.Length);f.Flush(true);}
 }
 static void Atomic(string p,string value){Save(p+".next",value);File.Move(p+".next",p);}
 static string Read(string p,int max){
  var f=new FileInfo(p);Require(f.Exists&&f.Length<=max&&(f.Attributes&FileAttributes.ReparsePoint)==0,"FILE_SCOPE");
  return File.ReadAllText(p,Encoding.ASCII);
 }
 static long Reserve(){var m=new Memory();m.length=(uint)Marshal.SizeOf(typeof(Memory));Require(GlobalMemoryStatusEx(ref m),"MEMORY_QUERY");return checked((long)m.available);}
 static bool Exact(string actual,string expected){return actual==expected;}
 static string[] Actions={"CLOSE_MAIN","REOPEN","CLOSE_MAIN","EXIT"};
 static string[] From={"VISIBLE","HIDDEN","VISIBLE","HIDDEN"},To={"HIDDEN","VISIBLE","HIDDEN","EXITED"};
 static string Intent(string nonce,int n){return nonce+" "+n+" "+Actions[n-1];}
 static string Request(string nonce,int n){return nonce+" "+n+" "+From[n-1]+" "+To[n-1];}
 static string Reply(string nonce,int n){return Request(nonce,n)+" "+To[n-1];}
 static int SelfTest(){
  int n=0;var c=new Context{Sid="S",Type=3,Integrity=8192};
  Action<bool> check=x=>{Require(x,"SELFTEST");n++;};
  check(Eligible(c,"S"));c.Type=1;check(Eligible(c,"S"));c.Type=2;check(!Eligible(c,"S"));c.Type=3;
  c.Elevated=true;check(!Eligible(c,"S"));c.Elevated=false;c.Admin=true;check(!Eligible(c,"S"));c.Admin=false;
  c.UIAccess=true;check(!Eligible(c,"S"));c.UIAccess=false;c.Integrity=12288;check(!Eligible(c,"S"));c.Integrity=8192;
  check(!Eligible(c,"T"));check(!Eligible(null,"S"));
  check(Exact(Intent("N",1),"N 1 CLOSE_MAIN"));check(Exact(Intent("N",4),"N 4 EXIT"));
  check(Exact(Reply("N",2),"N 2 HIDDEN VISIBLE VISIBLE"));check(Exact(Reply("N",4),"N 4 HIDDEN EXITED EXITED"));
  check(!Exact(Reply("N",4),"X 4 HIDDEN EXITED EXITED"));check(!Exact(Reply("N",4),"N 4 HIDDEN EXITED HIDDEN"));
  Console.WriteLine("{\"status\":\"SELFTEST_PASS\",\"checks\":"+n+"}");return 0;
 }
 sealed class Run {
  readonly string dir,nonce,sid,exe,mail;
  readonly int session;readonly Stopwatch watch=Stopwatch.StartNew();
  Process bridge,child;Context selfToken,bridgeToken,childToken;
  bool exitSent,bridgeExited,childExited,receiptVerified;int bridgeCode=-1,childCode=-1,actions,popups;
  long samples,peak,min=long.MaxValue,lastAt;
  string stage="PREFLIGHT",reason="NONE";
  Task<string> errors;Task<string> pending;
  internal Run(string root,string nonce,int session,string sid){dir=root;this.nonce=nonce;this.session=session;this.sid=sid;exe=Path.Combine(dir,"AcademIQ.ANE.exe");mail=Path.Combine(dir,"tray-"+nonce);}
  void Budget(){Require(!File.Exists(Path.Combine(dir,"stop.request")),"PARENT_STOP");using(var self=Process.GetCurrentProcess()){self.Refresh();Require(self.PrivateMemorySize64<=HostLimit&&Reserve()>=ReserveLimit,"RESOURCE");}Require(watch.ElapsedMilliseconds<95000,"TARGET_TIMEOUT");}
  Match Heartbeat(){
   string p=Path.Combine(dir,"ready.json");
   var m=Regex.Match(Read(p,8192),@"\A\{""hash"":""([0-9a-f]{64})"",""session"":([0-9]+),""pid"":([0-9]+),""at"":([0-9]+),""combinedBytes"":([0-9]+),""reserveBytes"":([0-9]+)\}\z");
   Require(m.Success&&m.Groups[1].Value==BinaryHash&&int.Parse(m.Groups[2].Value)==session,"HEARTBEAT_IDENTITY");
   return m;
  }
  void Ready(){
   Budget();Require(bridge!=null&&!bridge.HasExited,"BRIDGE_EXIT");
   Match m=null;
   // Only missing/temporarily unreadable file is retried; invalid identity or resource denial is fatal.
   for(int i=0;i<7;i++){
    try{m=Heartbeat();break;}catch(IOException){if(i==6)throw;Thread.Sleep(20);}catch(InvalidOperationException e){if(e.Message!="FILE_SCOPE"||i==6)throw;Thread.Sleep(20);}
   }
   Require(m!=null,"HEARTBEAT_READ");
   int pid=int.Parse(m.Groups[3].Value);long at=long.Parse(m.Groups[4].Value),bytes=long.Parse(m.Groups[5].Value),reserve=long.Parse(m.Groups[6].Value);
   long now=(long)(DateTime.UtcNow-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;
   Require(at>=lastAt&&now-at>=-250&&now-at<=2000,"HEARTBEAT_STALE");lastAt=at;
   Require(bytes>0&&bytes<=Ceiling&&reserve>=ReserveLimit,"RESOURCE");samples++;peak=Math.Max(peak,bytes);min=Math.Min(min,reserve);
   if(child==null){
    child=Process.GetProcessById(pid);
    Require(child.Id!=bridge.Id&&child.SessionId==session&&child.StartTime>=bridge.StartTime&&String.Equals(child.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase),"CHILD_IDENTITY");
    childToken=Token(child);Require(Eligible(childToken,sid),"CHILD_TOKEN");
   }
   Require(child.Id==pid&&!child.HasExited,"CHILD_IDENTITY");
  }
  void AwaitFile(string name,string expected){
   string p=Path.Combine(mail,name);
   while(!File.Exists(p)){Ready();Thread.Sleep(50);}
   Require(Exact(Read(p,128),expected),"MAILBOX_RECEIPT");
  }
  void Tray(int n){
   Ready();Require(n==actions+1,"TRAY_ORDER");
   Atomic(Path.Combine(mail,"drive-"+n),Intent(nonce,n));
   AwaitFile("driven-"+n,Intent(nonce,n));AwaitFile("intent-"+n,Intent(nonce,n));
   Ready();Atomic(Path.Combine(mail,"request-"+n),Request(nonce,n));
   AwaitFile("reply-"+n,Reply(nonce,n));actions=n;
  }
  void Frame(string expected){
   pending=bridge.StandardOutput.ReadLineAsync();
   while(!pending.Wait(100))Ready();
   string line=pending.Result;pending=null;Require(line!=null&&line.Length<=128&&line==expected,"POPUP_RECEIPT");
  }
  void Popup(int n){
   Ready();Require(n==popups+1,"POPUP_ORDER");
   string key=Guid.NewGuid().ToString("N")+" "+new string(n==1?'a':'b',64);
   bridge.StandardInput.WriteLine("SHOW "+key);bridge.StandardInput.Flush();
   Frame("PRESENTED "+key);Frame("CLOSED "+key);popups=n;
  }
  void StopBridge(){
   if(bridge==null)return;
   try{
    if(!bridge.HasExited&&!exitSent){exitSent=true;bridge.StandardInput.WriteLine("EXIT");bridge.StandardInput.Flush();bridge.StandardInput.Close();}
    bridgeExited=bridge.WaitForExit(7000);if(bridgeExited)bridgeCode=bridge.ExitCode;
   }catch{}
   if(child!=null)try{childExited=child.WaitForExit(2000);if(childExited)childCode=child.ExitCode;}catch{}
  }
  internal int Execute(){
   try{
    using(var self=Process.GetCurrentProcess()){Require(self.SessionId==session&&Environment.UserInteractive,"SESSION");selfToken=Token(self);Require(Eligible(selfToken,sid),"SELF_TOKEN");}
    Budget();Require(new FileInfo(exe).Length==24576&&Hash(exe)==BinaryHash,"BINARY_PIN");
    Require(!Directory.Exists(mail)&&!File.Exists(Path.Combine(dir,"ready.json"))&&!File.Exists(Path.Combine(dir,"supervisor.receipt.json")),"ATTEMPT_EXISTS");
    Directory.CreateDirectory(mail);
    stage="START";
    var si=new ProcessStartInfo(exe,"--tray-auto-supervise "+BinaryHash+" "+session+" "+nonce){WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true};
    bridge=Process.Start(si);Require(bridge!=null,"BRIDGE_START");
    errors=bridge.StandardError.ReadToEndAsync();
    bridgeToken=Token(bridge);Require(bridge.SessionId==session&&Eligible(bridgeToken,sid),"BRIDGE_TOKEN");
    long until=watch.ElapsedMilliseconds+10000;
    while(!File.Exists(Path.Combine(dir,"ready.json"))){Budget();Require(watch.ElapsedMilliseconds<until&&!bridge.HasExited,"READY_TIMEOUT");Thread.Sleep(50);}
    Ready();AwaitFile("ready",nonce+" VISIBLE");
    stage="TRAY";Tray(1);Popup(1);Tray(2);Tray(3);Popup(2);Tray(4);
    stage="EXIT";StopBridge();
    Require(bridgeExited&&bridgeCode==0&&childExited&&childCode==0&&errors.Wait(2000)&&errors.Result.Length==0,"EXIT_RECEIPT");
    string r=Read(Path.Combine(dir,"supervisor.receipt.json"),8192);
    var m=Regex.Match(r,@"\A\{""status"":""COMPLETE"",""reason"":""NONE"",""hash"":""([0-9a-f]{64})"",""session"":([0-9]+),""pid"":([0-9]+),""childExitObserved"":true,""childExitCode"":0,""forced"":false,""shows"":2,""closed"":2,""samples"":([0-9]+),""peakCombinedBytes"":([0-9]+),""minimumReserveBytes"":([0-9]+)\}\z");
    Require(m.Success&&m.Groups[1].Value==BinaryHash&&int.Parse(m.Groups[2].Value)==session&&int.Parse(m.Groups[3].Value)==child.Id&&long.Parse(m.Groups[4].Value)>0&&long.Parse(m.Groups[5].Value)<=Ceiling&&long.Parse(m.Groups[6].Value)>=ReserveLimit,"SUPERVISOR_RECEIPT");
    receiptVerified=true;samples=long.Parse(m.Groups[4].Value);peak=Math.Max(peak,long.Parse(m.Groups[5].Value));min=Math.Min(min,long.Parse(m.Groups[6].Value));
   }catch(Exception e){reason=Regex.IsMatch(e.Message,@"\A[A-Z_]{1,64}\z")?e.Message:"FIXTURE_EXCEPTION";}
   finally{if(!bridgeExited)StopBridge();if(bridge!=null)bridge.Dispose();if(child!=null)child.Dispose();}
   bool pass=reason=="NONE"&&receiptVerified&&actions==4&&popups==2&&bridgeExited&&childExited&&bridgeCode==0&&childCode==0;
   string receipt="{\"status\":\""+(pass?"STANDARD_PRESENTER_COMPLETE":"STOP")+"\",\"stage\":\""+stage+"\",\"reason\":\""+reason+"\",\"nonce\":\""+nonce+"\",\"selfLimited\":"+B(Eligible(selfToken,sid))+",\"supervisorLimited\":"+B(Eligible(bridgeToken,sid))+",\"presenterLimited\":"+B(Eligible(childToken,sid))+",\"tokenElevationType\":"+(selfToken==null?0:selfToken.Type)+",\"integrityRid\":"+(selfToken==null?0:selfToken.Integrity)+",\"actions\":"+actions+",\"popups\":"+popups+",\"bridgeExitObserved\":"+B(bridgeExited)+",\"bridgeExitCode\":"+bridgeCode+",\"childExitObserved\":"+B(childExited)+",\"childExitCode\":"+childCode+",\"supervisorReceiptVerified\":"+B(receiptVerified)+",\"resourceSamples\":"+samples+",\"peakCombinedBytes\":"+peak+",\"minimumReserveBytes\":"+(samples==0?0:min)+",\"windowsOnlyFixture\":true,\"fullApplicationVerified\":false}";
   Atomic(Path.Combine(dir,"standard.receipt.json"),receipt);return pass?0:1;
  }
 }
 [STAThread] static int Main(string[] args){
  try{
   if(args.Length==1&&args[0]=="--selftest")return SelfTest();
   Require(args.Length==3&&args[0]=="--run"&&Regex.IsMatch(args[1],@"\A[0-9a-f]{32}\z"),"ARGUMENTS");
   int session=int.Parse(args[2],CultureInfo.InvariantCulture);Require(session>0,"SESSION");
   string dir=AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
   Require(new DirectoryInfo(dir).Name=="windows-attempt"&&new DirectoryInfo(dir).Parent.Name=="p4-ane-0396"&&new DirectoryInfo(dir).Parent.Parent.Name==".academiq-local","WORKSPACE");
   string claim=Read(Path.Combine(dir,"invocation.claim"),256);
   string[] p=claim.Split(' ');Require(p.Length==3&&p[0]==args[1]&&p[1]==args[2]&&Regex.IsMatch(p[2],@"\AS-1-5-21-(?:[0-9]+-){3}[0-9]+\z"),"CLAIM");
   Require(!File.Exists(Path.Combine(dir,"standard.receipt.json")),"ATTEMPT_EXISTS");
   Save(Path.Combine(dir,"entry.claim"),args[1]); // exclusive start, before launch
   return new Run(dir,args[1],session,p[2]).Execute();
  }catch{return 1;}
 }
}
