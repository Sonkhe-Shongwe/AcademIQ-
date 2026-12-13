// EV-0316. One explicitly launched synthetic reminder; no scheduler, native toast or startup.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.Security.Principal;
using System.Text.RegularExpressions;
using System.Windows.Forms;

internal sealed class Popup : Form {
 internal readonly Label Heading, Body;
 internal readonly Button Dismiss;
 protected override bool ShowWithoutActivation { get { return true; } }
 internal Popup(){
  Text="AcademIQ | Academic reminder";ClientSize=new Size(420,176);
  FormBorderStyle=FormBorderStyle.FixedToolWindow;StartPosition=FormStartPosition.Manual;
  ShowInTaskbar=false;TopMost=true;MaximizeBox=false;MinimizeBox=false;AutoScaleMode=AutoScaleMode.Font;
  BackColor=Color.White;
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
internal sealed class Session : ApplicationContext {
 readonly Stopwatch elapsed=Stopwatch.StartNew();readonly Form main=new Form();
 readonly NotifyIcon tray=new NotifyIcon();readonly ContextMenuStrip menu=new ContextMenuStrip();
 readonly Timer timer=new Timer();readonly ToolStripMenuItem open,exit;
 Popup popup;int stage;long shownAt,restoredAt;bool stopping;
 internal int PopupCount;internal bool Hidden,Visible,Layout,Dismissed,Restored,TrayDisposed,MainDisposed,TimerDisposed;
 internal Session(){
  main.Text="AcademIQ | Synthetic reminder session";main.ClientSize=new Size(460,120);
  main.StartPosition=FormStartPosition.CenterScreen;
  main.Controls.Add(new Label{Text="Synthetic academic reminder session. Automated verification.",Dock=DockStyle.Fill,Padding=new Padding(16)});
  open=new ToolStripMenuItem("Open AcademIQ");open.Click+=(s,e)=>{if(stopping)return;main.WindowState=FormWindowState.Normal;main.Show();main.Activate();Restored=main.Visible&&main.WindowState==FormWindowState.Normal;};
  exit=new ToolStripMenuItem("Exit AcademIQ");exit.Click+=(s,e)=>Stop();
  menu.Items.Add(open);menu.Items.Add(exit);tray.Icon=SystemIcons.Information;tray.Text="AcademIQ synthetic reminder";
  tray.ContextMenuStrip=menu;tray.DoubleClick+=(s,e)=>open.PerformClick();tray.Visible=true;
  main.Show();main.Hide();Hidden=!main.Visible;
  timer.Interval=200;timer.Tick+=(s,e)=>Tick();timer.Start();
 }
 void Tick(){
  if(stopping)return;
  if(elapsed.ElapsedMilliseconds>=15000){Stop();return;}
  if(stage==0){
   stage=1;Hidden=Hidden&&!main.Visible;popup=new Popup();popup.FormClosed+=(s,e)=>{Dismissed=true;};
   popup.Show();PopupCount++;Visible=popup.Visible&&!main.Visible;Layout=popup.FitAndMeasure();shownAt=elapsed.ElapsedMilliseconds;return;
  }
  if(stage==1&&elapsed.ElapsedMilliseconds-shownAt>=8000){
   if(!popup.IsDisposed&&popup.Visible)popup.Dismiss.PerformClick();
   Dismissed=Dismissed&&popup.IsDisposed;
   open.PerformClick();restoredAt=elapsed.ElapsedMilliseconds;stage=2;return;
  }
  if(stage==2&&elapsed.ElapsedMilliseconds-restoredAt>=600){Restored=Restored&&main.Visible&&main.WindowState==FormWindowState.Normal;exit.PerformClick();}
 }
 internal void Stop(){
  if(stopping)return;stopping=true;
  timer.Stop();timer.Dispose();TimerDisposed=true;
  if(popup!=null&&!popup.IsDisposed){popup.Close();popup.Dispose();}
  tray.Visible=false;tray.Dispose();menu.Dispose();TrayDisposed=true;
  main.Close();main.Dispose();MainDisposed=main.IsDisposed;
  ExitThread();
 }
 internal bool Passed {get{return stage==2&&PopupCount==1&&Hidden&&Visible&&Layout&&Dismissed&&Restored&&TrayDisposed&&MainDisposed&&TimerDisposed;}}
}
internal static class Program {
 static string B(bool b){return b?"true":"false";}
 [STAThread] static int Main(string[] args){
  Session s=null;
  try{
   int session;
   if(args.Length!=3||!Regex.IsMatch(args[0],@"\A[0-9a-f]{32}\z")||!Regex.IsMatch(args[1],@"\A[0-9a-f]{64}\z")||!int.TryParse(args[2],NumberStyles.None,CultureInfo.InvariantCulture,out session)||session<=0)return 2;
   using(var self=Process.GetCurrentProcess()){
    if(self.SessionId!=session||!Environment.UserInteractive||!new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))return 3;
    Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    s=new Session();Application.Run(s);
    Console.WriteLine("{\"nonce\":\""+args[0]+"\",\"ticket\":\""+args[1]+"\",\"session\":"+session.ToString(CultureInfo.InvariantCulture)+",\"pid\":"+self.Id.ToString(CultureInfo.InvariantCulture)+",\"popupCount\":"+s.PopupCount.ToString(CultureInfo.InvariantCulture)+",\"hidden\":"+B(s.Hidden)+",\"visible\":"+B(s.Visible)+",\"layout\":"+B(s.Layout)+",\"dismissed\":"+B(s.Dismissed)+",\"restored\":"+B(s.Restored)+",\"trayDisposed\":"+B(s.TrayDisposed)+",\"mainDisposed\":"+B(s.MainDisposed)+",\"timerDisposed\":"+B(s.TimerDisposed)+"}");
    return s.Passed?0:1;
   }
  }catch(Exception){return 1;}
  finally{if(s!=null)s.Stop();}
 }
}
