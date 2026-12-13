// Optional bounded tray channel, separate from popup stdio. Synthetic target only.
using System;
using System.IO;
using System.Drawing;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
internal sealed class TrayMailbox : IDisposable {
 readonly string dir,nonce;
 readonly Form window;
 readonly TraySurface surface;
 int seq=0,events=0;
 bool disposed;
 readonly bool automatic;
 int driven;
 string state="VISIBLE";
 internal TrayMailbox(string nonce,bool automatic){
  this.automatic=automatic;
  if(!automatic)throw new ArgumentException("AUTO_ONLY");
  if(!Regex.IsMatch(nonce,@"\A[0-9a-f]{32}\z"))throw new ArgumentException("TRAY_ID");
  this.nonce=nonce;dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"tray-"+nonce);
  if(!Directory.Exists(dir)||(File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new IOException("TRAY_SCOPE");
  window=new Form{Text="AcademIQ | Synthetic tray verification",ClientSize=new Size(420,150),StartPosition=FormStartPosition.CenterScreen};
  window.Controls.Add(new Label{Text="Synthetic verification window. Close to request background operation; use the tray menu to reopen or exit.",Dock=DockStyle.Fill,Padding=new Padding(12)});
  window.Show();
  surface=new TraySurface(window,SystemIcons.Application,()=>Intent("REOPEN"),()=>Intent("CLOSE_MAIN"),()=>Intent("EXIT"));
  Save("ready",nonce+" VISIBLE");
 }
 void Save(string name,string text){
  string p=Path.Combine(dir,name),tmp=p+".next";
  using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){var b=Encoding.ASCII.GetBytes(text);f.Write(b,0,b.Length);f.Flush(true);}
  File.Move(tmp,p);
 }
 void Intent(string kind){if(disposed||events>=16)return;Save("intent-"+(++events),nonce+" "+events+" "+kind);}
 internal void Tick(){
  if(disposed||seq>=16||state=="EXITED")return;
  // Four exact ordered test requests, separate from actual intent and transition receipts.
  if(automatic&&driven<4&&events==driven&&seq==driven){
   int n=driven+1;string drive=Path.Combine(dir,"drive-"+n);
   if(File.Exists(drive)){
    var fi=new FileInfo(drive);
    if(fi.Length>128||(fi.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("AUTO_FRAME");
    string action=n==1||n==3?"CLOSE_MAIN":n==2?"REOPEN":"EXIT";
    if(File.ReadAllText(drive,Encoding.ASCII)!=nonce+" "+n+" "+action)throw new IOException("AUTO_FRAME");
    surface.DriveOwnedControl(action);
    if(events!=n)throw new IOException("AUTO_CALLBACK_MISSING");
    driven=n;Save("driven-"+n,nonce+" "+n+" "+action);
   }
  }
  int next=seq+1;string f=Path.Combine(dir,"request-"+next);
  if(!File.Exists(f))return;
  var info=new FileInfo(f);if(info.Length>128||(info.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("TRAY_FRAME");
  string raw=File.ReadAllText(f,Encoding.ASCII);
  var m=Regex.Match(raw,@"\A([0-9a-f]{32}) ([0-9]+) (VISIBLE|HIDDEN) (VISIBLE|HIDDEN|EXITED)\z");
  if(!m.Success||m.Groups[1].Value!=nonce||m.Groups[2].Value!=next.ToString(System.Globalization.CultureInfo.InvariantCulture)||m.Groups[3].Value!=state)throw new IOException("TRAY_FRAME");
  string to=m.Groups[4].Value;
  string result=surface.Transition(state,to);
  seq=next;Save("reply-"+seq,nonce+" "+seq+" "+state+" "+to+" "+result);
  if(result!=to)throw new IOException("TRAY_UNKNOWN");
  state=to;
 }
 public void Dispose(){if(disposed)return;disposed=true;surface.Dispose();window.Dispose();}
}
