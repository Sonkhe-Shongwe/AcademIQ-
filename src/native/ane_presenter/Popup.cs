// EV-0369 reusable synthetic desktop presenter candidate. No native toast, startup or installation.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.Collections.Generic;
using System.Threading;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Timer = System.Windows.Forms.Timer;

internal sealed class Popup : Form {
 internal readonly Label Heading, Body;
 internal readonly Button Dismiss;
 protected override bool ShowWithoutActivation { get { return true; } }
 internal Popup(){
  Text="AcademIQ | Academic reminder";ClientSize=new Size(420,176);
  FormBorderStyle=FormBorderStyle.FixedToolWindow;StartPosition=FormStartPosition.Manual;
  ShowInTaskbar=false;TopMost=true;MaximizeBox=false;MinimizeBox=false;AutoScaleMode=AutoScaleMode.Font;
  BackColor=Color.White;
  string icoPath=System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"academiq.ico");
  if(System.IO.File.Exists(icoPath)){try{Icon=new Icon(icoPath);}catch{}}
  var p=new TableLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(14),RowCount=3,ColumnCount=1};
  p.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
  p.RowStyles.Add(new RowStyle(SizeType.AutoSize));p.RowStyles.Add(new RowStyle(SizeType.Percent,100));p.RowStyles.Add(new RowStyle(SizeType.AutoSize));
  Heading=new Label{Text="AcademIQ | Reminder",AutoSize=true,Font=new Font(SystemFonts.MessageBoxFont.FontFamily,13,FontStyle.Bold)};
  Body=new Label{Text="A synthetic academic reminder is due.",AutoSize=false,Dock=DockStyle.Fill,Padding=new Padding(0,8,0,0)};
  Dismiss=new Button{Text="Dismiss",AccessibleName="Dismiss reminder",AutoSize=true,MinimumSize=new Size(90,32),Anchor=AnchorStyles.Right};
  Dismiss.Click+=(s,e)=>Close();p.Controls.Add(Heading,0,0);p.Controls.Add(Body,0,1);p.Controls.Add(Dismiss,0,2);
  Controls.Add(p);AcceptButton=Dismiss;
 }
 internal bool FitAndMeasure(){
  var a=Screen.FromControl(this).WorkingArea;
  Size=new Size(Math.Min(Width,a.Width),Math.Min(Height,a.Height));
  Location=new Point(Math.Max(a.Left,a.Right-Width-12),Math.Max(a.Top,a.Bottom-Height-12));PerformLayout();
  var client=RectangleToScreen(ClientRectangle);
  var h=Heading.RectangleToScreen(Heading.ClientRectangle);var b=Body.RectangleToScreen(Body.ClientRectangle);
  var d=Dismiss.RectangleToScreen(Dismiss.ClientRectangle);
  var measure=TextRenderer.MeasureText(Body.Text,Body.Font,new Size(Math.Max(1,Body.ClientSize.Width),int.MaxValue),TextFormatFlags.WordBreak|TextFormatFlags.NoPrefix);
  return a.Contains(Bounds)&&client.Contains(h)&&client.Contains(b)&&client.Contains(d)&&
   Heading.Visible&&Body.Visible&&Dismiss.Visible&&Dismiss.Enabled&&
   Heading.PreferredSize.Width<=Heading.ClientSize.Width&&measure.Height+Body.Padding.Vertical<=Body.ClientSize.Height&&
   Dismiss.ClientSize.Width>=60&&Dismiss.ClientSize.Height>=20;
 }
}
internal sealed class Presenter : ApplicationContext {
 readonly Timer timer=new Timer();
 readonly Stopwatch elapsed=Stopwatch.StartNew();
 readonly Queue<string> commands=new Queue<string>();
 readonly HashSet<string> issued=new HashSet<string>(StringComparer.Ordinal);
 readonly object gate=new object();
 Popup popup; string active,lastClosed; long shownAt; bool eof,invalid,stopping,layoutPassed;
 internal bool Failed {get;private set;}
 readonly TrayMailbox tray;
 internal Presenter(string trayNonce=null){
  if(trayNonce!=null)tray=new TrayMailbox(trayNonce);
  timer.Interval=50;timer.Tick+=(s,e)=>Tick();timer.Start();
  var reader=new Thread(ReadCommands);reader.IsBackground=true;reader.Start();
 }
 void ReadCommands(){
  try {
   while(true){
    var b=new System.Text.StringBuilder(); int ch;
    while((ch=Console.In.Read())!=-1&&ch!='\n'){
     if(b.Length>=128){lock(gate){invalid=true;}return;}
     b.Append((char)ch);
    }
    if(ch==-1){lock(gate){eof=true;}return;}
    string line=b.ToString().TrimEnd('\r');
    lock(gate){if(commands.Count>=16){invalid=true;return;}commands.Enqueue(line);}
   }
  }catch{lock(gate){invalid=true;}}
 }
 static void Emit(string kind,string key){Console.WriteLine(kind+" "+key);Console.Out.Flush();}
 void Tick(){
  try{
   if(stopping)return;
   string line=null;bool stop,fail;
   lock(gate){fail=invalid;stop=eof;if(commands.Count>0)line=commands.Dequeue();}
   if(fail){Stop(true);return;}
   if(stop||elapsed.ElapsedMilliseconds>=140000){Stop(false);return;}
   if(tray!=null)tray.Tick();
   if(popup!=null&&elapsed.ElapsedMilliseconds-shownAt>=25000){popup.Close();}
   if(line==null)return;
   if(line=="EXIT"){Stop(false);return;}
   var match=Regex.Match(line,@"\A(SHOW|STOP) ([0-9a-f]{32}) ([0-9a-f]{64})\z");
   if(!match.Success){Stop(true);return;}
   string key=match.Groups[2].Value+" "+match.Groups[3].Value;
   if(match.Groups[1].Value=="STOP"){
    if(active==key&&popup!=null){popup.Close();if(lastClosed!=key){Stop(true);return;}}
    else if(lastClosed!=key){Stop(true);return;}
    Emit("STOPPED",key);return;
   }
   if(popup!=null||issued.Count>=2||!issued.Add(key)){Stop(true);return;}
   active=key;layoutPassed=false;popup=new Popup();
   popup.FormClosed+=(s,e)=>{
    string closed=active;popup=null;active=null;
    if(layoutPassed){lastClosed=closed;Emit("CLOSED",closed);}
   };
   popup.Show();layoutPassed=popup.FitAndMeasure();
   if(!layoutPassed){Stop(true);return;}
   shownAt=elapsed.ElapsedMilliseconds;Emit("PRESENTED",key);
  }catch{Stop(true);}
 }
 internal void Stop(bool fail){
  if(stopping)return;stopping=true;Failed=fail;
  timer.Stop();timer.Dispose();
  if(tray!=null)tray.Dispose();
  if(popup!=null&&!popup.IsDisposed){popup.Close();if(popup!=null){popup.Dispose();popup=null;}}
  ExitThread();
 }
}
internal static class Program {
 [STAThread] static int Main(string[] args){
  Presenter presenter=null;
  try{
   if(args.Length==3&&args[0]=="--supervise")return Supervisor.Run(args[1],args[2]);
   if(args.Length==4&&args[0]=="--tray-supervise")return Supervisor.Run(args[1],args[2],args[3]);
   int expected;
   bool trayMode=args.Length==3&&args[0]=="--tray-session"&&Regex.IsMatch(args[2],@"\A[0-9a-f]{32}\z");
   if(!(trayMode||args.Length==2&&args[0]=="--session")||!int.TryParse(args[1],NumberStyles.None,CultureInfo.InvariantCulture,out expected)||expected<=0)return 2;
   using(var self=Process.GetCurrentProcess()){
    if(self.SessionId!=expected||!Environment.UserInteractive)return 3;
    Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    presenter=new Presenter(trayMode?args[2]:null);Application.Run(presenter);
    return presenter.Failed?1:0;
   }
  }catch{return 1;}
  finally{if(presenter!=null)presenter.Stop(true);}
 }
}
