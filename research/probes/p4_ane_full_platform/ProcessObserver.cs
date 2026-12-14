// Bounded synthetic target observer. Query/synchronize handles only, no token or OS mutation.
using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Globalization;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;
internal static class ProcessObserver {
 const uint Access=0x00101000; // SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION
 const long Ceiling=350000000, Reserve=500000000;
 [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr OpenProcess(uint access,bool inherit,uint pid);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr OpenJobObject(uint access,bool inherit,string name);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool IsProcessInJob(IntPtr process,IntPtr job,out bool member);
 internal static string JobName(string nonce){Need(Regex.IsMatch(nonce,@"\A[0-9a-f]{32}\z"));return "Local\\AcademIQ.ANE."+nonce;}
 static string jobName;
 static void RequireJob(IntPtr process){IntPtr j=OpenJobObject(4,false,jobName);Need(j!=IntPtr.Zero);try{bool member;Need(IsProcessInJob(process,j,out member)&&member);}finally{CloseHandle(j);}}
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 [DllImport("kernel32.dll")] static extern uint GetProcessId(IntPtr h);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool ProcessIdToSessionId(uint pid,out uint session);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint WaitForSingleObject(IntPtr h,uint ms);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetExitCodeProcess(IntPtr h,out uint code);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetProcessTimes(IntPtr h,out long creation,out long exit,out long kernel,out long user);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool QueryFullProcessImageName(IntPtr h,uint flags,StringBuilder name,ref uint size);
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool OpenProcessToken(IntPtr h,uint access,out IntPtr token);
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool GetTokenInformation(IntPtr t,int kind,IntPtr data,int size,out int needed);
 [StructLayout(LayoutKind.Sequential)] struct Counters {public uint size,faults;public UIntPtr peakWorking,working,peakPaged,paged,peakNonPaged,nonPaged,pagefile,peakPagefile,privateBytes;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool K32GetProcessMemoryInfo(IntPtr h,ref Counters c,uint size);
 [StructLayout(LayoutKind.Sequential)] struct Memory {public uint size,load;public ulong total,available,pageTotal,pageAvailable,virtualTotal,virtualAvailable,extended;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GlobalMemoryStatusEx(ref Memory m);
 static void Need(bool ok){if(!ok)throw new InvalidOperationException("OBSERVER_DENIED");}
 static IntPtr Info(IntPtr t,int kind){int n;GetTokenInformation(t,kind,IntPtr.Zero,0,out n);Need(n>0&&n<=65536);IntPtr p=Marshal.AllocHGlobal(n);if(!GetTokenInformation(t,kind,p,n,out n)){Marshal.FreeHGlobal(p);throw new InvalidOperationException("TOKEN_QUERY");}return p;}
 static int Number(IntPtr t,int kind){IntPtr p=Info(t,kind);try{return Marshal.ReadInt32(p);}finally{Marshal.FreeHGlobal(p);}}
 internal static string EligibleSid(IntPtr h){IntPtr t;Need(OpenProcessToken(h,8,out t));IntPtr user=IntPtr.Zero,il=IntPtr.Zero,groups=IntPtr.Zero;
  try{user=Info(t,1);il=Info(t,25);groups=Info(t,2);string sid=new SecurityIdentifier(Marshal.ReadIntPtr(user)).Value;string integrity=new SecurityIdentifier(Marshal.ReadIntPtr(il)).Value;
   int type=Number(t,18);Need((type==1||type==3)&&Number(t,20)==0&&Number(t,26)==0&&integrity=="S-1-16-8192");int count=Marshal.ReadInt32(groups);Need(IntPtr.Size==8&&count>=0&&count<=1024);
   for(int i=0;i<count;i++){IntPtr item=IntPtr.Add(groups,8+16*i);int flags=Marshal.ReadInt32(item,8);Need(new SecurityIdentifier(Marshal.ReadIntPtr(item)).Value!="S-1-5-32-544"||(flags&4)==0||(flags&16)!=0);}return sid;
  }finally{if(user!=IntPtr.Zero)Marshal.FreeHGlobal(user);if(il!=IntPtr.Zero)Marshal.FreeHGlobal(il);if(groups!=IntPtr.Zero)Marshal.FreeHGlobal(groups);CloseHandle(t);}}
 sealed class Pin {internal readonly string File,Hash;internal Pin(string p,string hash){Need(Path.IsPathRooted(p)&&Path.GetFullPath(p)==p&&Regex.IsMatch(hash,"^[0-9a-f]{64}$"));File=p;Hash=hash;}internal void Verify(){var f=new FileInfo(File);Need(f.Exists&&f.Length>0&&f.Length<=128*1024*1024&&(f.Attributes&FileAttributes.ReparsePoint)==0);using(var s=System.IO.File.OpenRead(File))using(var h=SHA256.Create())Need(BitConverter.ToString(h.ComputeHash(s)).Replace("-","").ToLowerInvariant()==Hash);}}
 sealed class Held:IDisposable {internal readonly uint Pid,Session;internal readonly long Born;internal readonly string Sid;readonly IntPtr h;readonly Pin pin;
  internal Held(uint pid,Pin pin){Pid=pid;this.pin=pin;h=OpenProcess(Access,false,pid);Need(h!=IntPtr.Zero);try{uint session;Need(ProcessIdToSessionId(pid,out session)&&session>0);Session=session;long born,e,k,u;Need(GetProcessTimes(h,out born,out e,out k,out u));Born=born;Sid=EligibleSid(h);RequireJob(h);Live();pin.Verify();}catch{CloseHandle(h);throw;}}
  internal bool Exited(){uint w=WaitForSingleObject(h,0);Need(w==0||w==258);return w==0;}
  internal void Clean(){uint c;Need(Exited()&&GetExitCodeProcess(h,out c)&&c==0);}
  internal long Live(){Need(!Exited()&&GetProcessId(h)==Pid);uint session;Need(ProcessIdToSessionId(Pid,out session)&&session==Session&&EligibleSid(h)==Sid);long b,e,k,u;Need(GetProcessTimes(h,out b,out e,out k,out u)&&b==Born);var p=new StringBuilder(32768);uint n=(uint)p.Capacity;Need(QueryFullProcessImageName(h,0,p,ref n)&&String.Equals(p.ToString(),pin.File,StringComparison.OrdinalIgnoreCase));var c=new Counters();c.size=(uint)Marshal.SizeOf(typeof(Counters));Need(K32GetProcessMemoryInfo(h,ref c,c.size));long bytes=checked((long)c.privateBytes.ToUInt64());Need(bytes>0);return bytes;}
  public void Dispose(){CloseHandle(h);}}
 sealed class Observer:IDisposable {readonly object gate=new object();readonly Held host,self;readonly Dictionary<string,Pin> pins;readonly Dictionary<string,Held> children=new Dictionary<string,Held>();readonly Stopwatch watch=Stopwatch.StartNew();readonly Timer timer;bool fenced,finished;long samples,peak,min=long.MaxValue;
  internal Observer(Held host,Held self,Dictionary<string,Pin> pins){this.host=host;this.self=self;this.pins=pins;Need(host.Pid!=self.Pid&&host.Session==self.Session&&host.Sid==self.Sid&&self.Born>=host.Born);Sample();timer=new Timer(_=>{lock(gate){if(fenced||finished)return;try{Sample();}catch{fenced=true;}}},null,100,100);}
  void Sample(){Need(watch.ElapsedMilliseconds<115000);long total=checked(host.Live()+self.Live());foreach(var p in children.Values){if(p.Exited())p.Clean();else {try{total=checked(total+p.Live());}catch{if(!p.Exited())throw;p.Clean();}}}var m=new Memory();m.size=(uint)Marshal.SizeOf(typeof(Memory));Need(GlobalMemoryStatusEx(ref m));long available=checked((long)m.available);Need(total<=Ceiling&&available>=Reserve);samples++;peak=Math.Max(peak,total);min=Math.Min(min,available);}
  internal string Request(string line,string nonce){lock(gate){Need(!fenced&&!finished);try{var f=line.Split('\t');Need(f.Length==4&&f[0]==nonce);uint pid;Need(uint.TryParse(f[3],NumberStyles.None,CultureInfo.InvariantCulture,out pid));string op=f[1],role=f[2];Sample();if(op=="CHECK"||op=="FINISH"){Need(role=="-"&&pid==0);if(op=="FINISH"){Need(children.Count==0);finished=true;return line+"\tOK\t"+samples+"\t"+peak+"\t"+min;}}
   else {Need(pid>0&&pid!=host.Pid&&pid!=self.Pid&&pins.ContainsKey(role));Held existing;children.TryGetValue(role,out existing);if(op=="ADMIT"){if(existing!=null){Need(existing.Pid==pid);existing.Live();}else{foreach(var p in children.Values)Need(p.Pid!=pid);var pnew=new Held(pid,pins[role]);try{Need(pnew.Born>=self.Born&&pnew.Session==host.Session&&pnew.Sid==host.Sid);children.Add(role,pnew);}catch{pnew.Dispose();throw;}}Sample();}else if(op=="SETTLE"){Need(existing!=null&&existing.Pid==pid);existing.Clean();children.Remove(role);existing.Dispose();}else Need(false);}
   return line+"\tOK";}catch{fenced=true;throw;}}}
  internal bool Finished{get{lock(gate)return finished&&!fenced;}}
  public void Dispose(){lock(gate){finished=true;timer.Dispose();foreach(var p in children.Values)p.Dispose();children.Clear();}}}
 static byte[] Read(Stream s,int n){var b=new byte[n];int at=0;while(at<n){int got=s.Read(b,at,n-at);Need(got>0);at+=got;}return b;}
 static string Frame(Stream s){var b=Read(s,4);int n=(b[0]<<24)|(b[1]<<16)|(b[2]<<8)|b[3];Need(n>0&&n<=256);b=Read(s,n);foreach(byte x in b)Need(x==9||(x>=32&&x<=126));return Encoding.ASCII.GetString(b);}
 static void Write(Stream s,string value){byte[] b=Encoding.ASCII.GetBytes(value);s.Write(new byte[]{0,0,(byte)(b.Length>>8),(byte)b.Length},0,4);s.Write(b,0,b.Length);s.Flush();}
 static int Main(string[] a){if(a.Length>0&&a[0]=="--outer")return OuterJob.Run(a);try{Need(a.Length==15&&a[0]=="--observe"&&Regex.IsMatch(a[1],"^[0-9a-f]{64}$"));uint pid;Need(uint.TryParse(a[2],out pid)&&pid>0);var pins=new Dictionary<string,Pin>{{"custody",new Pin(a[7],a[8])},{"journal",new Pin(a[9],a[10])},{"supervisor",new Pin(a[11],a[12])},{"presenter",new Pin(a[11],a[12])}};Need(a[13]=="synthetic");jobName=JobName(a[14]);using(var host=new Held(pid,new Pin(a[3],a[4])))using(var self=new Held((uint)Process.GetCurrentProcess().Id,new Pin(a[5],a[6])))using(var observer=new Observer(host,self,pins)){var input=Console.OpenStandardInput();var output=Console.OpenStandardOutput();while(!observer.Finished)Write(output,observer.Request(Frame(input),a[1]));Need(input.ReadByte()==-1);return 0;}}catch{return 1;}}
}
