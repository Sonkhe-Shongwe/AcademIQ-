// EV-0372: bounded Windows-side ownership and resource supervisor. Synthetic data only.
using System;
using System.IO;
using System.Diagnostics;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;
internal static class Supervisor {
 [StructLayout(LayoutKind.Sequential)] struct Memory {public uint length,load; public ulong total,available,pageTotal,pageAvailable,virtualTotal,virtualAvailable,extended;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GlobalMemoryStatusEx(ref Memory m);
 static long Reserve(){var m=new Memory();m.length=(uint)Marshal.SizeOf(typeof(Memory));if(!GlobalMemoryStatusEx(ref m))throw new Exception("MEMORY");return checked((long)m.available);}
 static string Hash(string p){using(var h=SHA256.Create())using(var s=File.OpenRead(p)){return BitConverter.ToString(h.ComputeHash(s)).Replace("-","").ToLowerInvariant();}}
 static string B(bool b){return b?"true":"false";}
 static void Save(string p,string s){using(var f=new FileStream(p,FileMode.CreateNew,FileAccess.Write,FileShare.Read)){var b=System.Text.Encoding.ASCII.GetBytes(s);f.Write(b,0,b.Length);f.Flush(true);}}
 static void Heartbeat(string dir,string s){string p=Path.Combine(dir,"ready.json"),next=Path.Combine(dir,"ready.next");Save(next,s);if(File.Exists(p))File.Replace(next,p,null);else File.Move(next,p);}
 static long Now(){return (long)(DateTime.UtcNow-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;}
 sealed class Pipe {
  readonly Queue<string> q=new Queue<string>();readonly object gate=new object();bool ended,bad;
  internal Pipe(TextReader reader){var t=new Thread(()=>Read(reader));t.IsBackground=true;t.Start();}
  void Read(TextReader r){try{while(true){var b=new System.Text.StringBuilder();int ch;while((ch=r.Read())!=-1&&ch!='\n'){if(b.Length>=128)throw new Exception();b.Append((char)ch);}lock(gate){if(ch==-1){ended=true;if(b.Length!=0)bad=true;return;}if(q.Count>=16)throw new Exception();q.Enqueue(b.ToString().TrimEnd('\r'));}}}catch{lock(gate){bad=true;ended=true;}}}
  internal string Take(){lock(gate){return q.Count==0?null:q.Dequeue();}}
  internal bool Ended{get{lock(gate){return ended;}}}
  internal bool Bad{get{lock(gate){return bad;}}}
 }
 internal static int Run(string expectedHash,string sessionText,string trayNonce=null,bool automatic=false){
  const long LinuxEnvelope=200000000,Ceiling=350000000,Minimum=500000000;
  Process child=null;int session=0,pid=0,shows=0,closed=0,samples=0,code=-1;long peak=0,min=long.MaxValue;
  bool forced=false,exited=false,normal=false;string active=null,phase="NONE",reason="PREFLIGHT",dir=null;
  try{
   if(automatic!=(trayNonce!=null))throw new Exception();
   if(trayNonce!=null&&!Regex.IsMatch(trayNonce,@"\A[0-9a-f]{32}\z"))throw new Exception();
   if(!Regex.IsMatch(expectedHash,@"\A[0-9a-f]{64}\z")||!int.TryParse(sessionText,NumberStyles.None,CultureInfo.InvariantCulture,out session)||session<=0)throw new Exception();
   using(var self=Process.GetCurrentProcess()){
    string exe=self.MainModule.FileName;dir=Path.GetDirectoryName(exe);
    if(self.SessionId!=session||!Environment.UserInteractive||Hash(exe)!=expectedHash||File.Exists(Path.Combine(dir,"ready.json"))||File.Exists(Path.Combine(dir,"ready.next"))||File.Exists(Path.Combine(dir,"supervisor.receipt.json")))throw new Exception();
    reason="RESOURCE";if(Reserve()<Minimum||self.PrivateMemorySize64+LinuxEnvelope>Ceiling)throw new Exception();
    var si=new ProcessStartInfo(exe,trayNonce==null?"--session "+sessionText:"--tray-auto-session "+sessionText+" "+trayNonce){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=dir};
    reason="CHILD_START";child=Process.Start(si);if(child==null)throw new Exception();var handle=child.Handle;pid=child.Id;
    if(child.SessionId!=session)throw new Exception();
    var input=new Pipe(Console.In);var output=new Pipe(child.StandardOutput);var errors=new Pipe(child.StandardError);
    var watch=Stopwatch.StartNew();long lastSample=-1000;
    while(true){
     reason="TIMEOUT";if(watch.ElapsedMilliseconds>=115000)throw new Exception();
     reason="CHILD_EXIT";if(child.HasExited||output.Ended)throw new Exception();
     reason="PROTOCOL";if(input.Bad||output.Bad||errors.Bad||errors.Take()!=null)throw new Exception();
     if(watch.ElapsedMilliseconds-lastSample>=400){
      reason="RESOURCE";self.Refresh();child.Refresh();long bytes=checked(self.PrivateMemorySize64+child.PrivateMemorySize64+LinuxEnvelope),reserve=Reserve();
      samples++;peak=Math.Max(peak,bytes);min=Math.Min(min,reserve);
      if(bytes>Ceiling||reserve<Minimum)throw new Exception();
      Heartbeat(dir,"{\"hash\":\""+expectedHash+"\",\"session\":"+session+",\"pid\":"+pid+",\"at\":"+Now()+",\"combinedBytes\":"+bytes+",\"reserveBytes\":"+reserve+"}");
      lastSample=watch.ElapsedMilliseconds;
     }
     reason="PROTOCOL";
     string frame;while((frame=output.Take())!=null){
      var m=Regex.Match(frame,@"\A(PRESENTED|CLOSED|STOPPED) ([0-9a-f]{32} [0-9a-f]{64})\z");
      if(!m.Success||active==null||m.Groups[2].Value!=active)throw new Exception();
      string k=m.Groups[1].Value;
      if(k=="PRESENTED"&&phase=="ISSUED")phase="PRESENTED";
      else if(k=="CLOSED"&&phase=="PRESENTED"){closed++;phase="CLOSED";}
      else if(k=="STOPPED"&&phase=="CLOSED")phase="STOPPED";
      else throw new Exception();
      Console.WriteLine(frame);Console.Out.Flush();
     }
     string line=input.Take();
     if(line=="EXIT"||input.Ended){normal=line=="EXIT"&&shows==2&&closed==2&&phase=="CLOSED";reason=normal?"NONE":"INTERRUPTED";break;}
     if(line!=null){
      var m=Regex.Match(line,@"\A(SHOW|STOP) ([0-9a-f]{32} [0-9a-f]{64})\z");if(!m.Success)throw new Exception();
      string key=m.Groups[2].Value;
      if(m.Groups[1].Value=="SHOW"){
       if(shows>=2||!(phase=="NONE"||phase=="CLOSED"||phase=="STOPPED")||key==active)throw new Exception();
       reason="RESOURCE";self.Refresh();child.Refresh();long bytes=checked(self.PrivateMemorySize64+child.PrivateMemorySize64+LinuxEnvelope),reserve=Reserve();
       samples++;peak=Math.Max(peak,bytes);min=Math.Min(min,reserve);
       if(bytes>Ceiling||reserve<Minimum)throw new Exception();
       active=key;phase="ISSUED";shows++;
      }else if(key!=active||!(phase=="ISSUED"||phase=="PRESENTED"||phase=="CLOSED"))throw new Exception();
      child.StandardInput.WriteLine(line);child.StandardInput.Flush();
     }
     Thread.Sleep(25);
    }
   }
  }catch{normal=false;}
  finally{
   if(child!=null){
    try{if(!child.HasExited){try{child.StandardInput.WriteLine("EXIT");child.StandardInput.Flush();child.StandardInput.Close();}catch{}
      if(!child.WaitForExit(2000)){forced=true;child.Kill();}}
     exited=child.WaitForExit(2000);if(exited)code=child.ExitCode;
    }catch{normal=false;}finally{child.Dispose();}
   }
   bool pass=normal&&exited&&!forced&&code==0&&samples>0&&shows==2&&closed==2&&peak<=Ceiling&&min>=Minimum;
   if(dir!=null&&Regex.IsMatch(expectedHash,@"\A[0-9a-f]{64}\z")){
    try{Save(Path.Combine(dir,"supervisor.receipt.json"),"{\"status\":\""+(pass?"COMPLETE":"STOP")+"\",\"reason\":\""+(pass?"NONE":reason)+"\",\"hash\":\""+expectedHash+"\",\"session\":"+session+",\"pid\":"+pid+",\"childExitObserved\":"+B(exited)+",\"childExitCode\":"+code+",\"forced\":"+B(forced)+",\"shows\":"+shows+",\"closed\":"+closed+",\"samples\":"+samples+",\"peakCombinedBytes\":"+peak+",\"minimumReserveBytes\":"+(samples>0?min:0)+"}");}catch{pass=false;}
   }
   normal=pass;
  }
  return normal?0:1;
 }
}
