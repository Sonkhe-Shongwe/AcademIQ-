// EV-0312 / ADR-038 source-only. Synthetic WinForms popup/tray feasibility only.
// Existing interactive user process; never creates tasks, services, startup entries or native toasts.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Security.Principal;
using System.Text;
using System.Windows.Forms;

internal sealed class ReminderPopup : Form {
 protected override bool ShowWithoutActivation { get {return true;} }
 internal ReminderPopup(){
  Text="AcademIQ custom reminder test";ClientSize=new Size(430,190);
  FormBorderStyle=FormBorderStyle.FixedToolWindow;StartPosition=FormStartPosition.Manual;
  ShowInTaskbar=false;TopMost=true;MaximizeBox=false;MinimizeBox=false;
  AutoScaleMode=AutoScaleMode.Font;BackColor=Color.White;
  var panel=new TableLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(14),RowCount=3,ColumnCount=1};
  panel.RowStyles.Add(new RowStyle(SizeType.AutoSize));panel.RowStyles.Add(new RowStyle(SizeType.Percent,100));panel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
  panel.Controls.Add(new Label{Text="AcademIQ | Reminder test",AutoSize=true,Font=new Font(SystemFonts.MessageBoxFont.FontFamily,13,FontStyle.Bold)},0,0);
  panel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
  panel.Controls.Add(new Label{Text="Synthetic reminder.\nUse the tray icon to reopen AcademIQ.",AutoSize=false,Dock=DockStyle.Fill,Padding=new Padding(0,8,0,0)},0,1);
  var dismiss=new Button{Text="Dismiss",AccessibleName="Dismiss reminder",AutoSize=true,MinimumSize=new Size(90,32),Anchor=AnchorStyles.Right};dismiss.Click+=(s,e)=>Close();
  panel.Controls.Add(dismiss,0,2);Controls.Add(panel);AcceptButton=dismiss;
  Shown+=(s,e)=>{var a=Screen.FromControl(this).WorkingArea;Size=new Size(Math.Min(Width,a.Width),Math.Min(Height,a.Height));Location=new Point(Math.Max(a.Left,a.Right-Width-12),Math.Max(a.Top,a.Bottom-Height-12));PerformLayout();};
 }
}
internal sealed class DemoContext:ApplicationContext {
 readonly Stopwatch clock=Stopwatch.StartNew();
 readonly DemoReminder model=new DemoReminder();
 readonly Form main=new Form();
 readonly NotifyIcon tray=new NotifyIcon();
 readonly ContextMenuStrip menu=new ContextMenuStrip();
 readonly Timer timer=new Timer();
 readonly Label status=new Label();
 readonly Button arm=new Button(),cancel=new Button();
 ReminderPopup popup;
 int generation;
 bool stopping;
 bool firstArm, replacementArmed;
 internal bool Hidden, Cancelled, Shown, ShownWhileHidden, Dismissed, Reopened, ExitFromTray, TrayDisposed, TimedOut;
 internal int PopupCount, OpenRequests;
 internal bool RestoreVisible, RestoreNormal;
 internal DemoContext(){
  main.Text="AcademIQ custom reminder prototype";main.StartPosition=FormStartPosition.CenterScreen;
  main.ClientSize=new Size(650,320);main.MinimumSize=new Size(600,300);main.AutoScaleMode=AutoScaleMode.Font;
  var layout=new TableLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(18),ColumnCount=1,RowCount=5};
  layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));layout.RowStyles.Add(new RowStyle(SizeType.Percent,100));layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
  layout.Controls.Add(new Label{Text="AcademIQ | Background reminder prototype",AutoSize=true,Font=new Font(SystemFonts.MessageBoxFont.FontFamily,15,FontStyle.Bold)},0,0);
  layout.Controls.Add(new Label{Text="Synthetic test only. No startup registration, native toast or academic database.",AutoSize=true,Padding=new Padding(0,8,0,8)},0,1);
  status.Text="1. Click Arm first reminder. 2. Click Cancel pending while this window is still open. 3. Click Arm replacement and hide. Locate the blue information icon near the Windows clock.";status.Dock=DockStyle.Fill;layout.Controls.Add(status,0,2);
  var buttons=new FlowLayoutPanel{AutoSize=true,Dock=DockStyle.Fill,WrapContents=true};
  arm.Text="Arm first reminder";arm.AutoSize=true;arm.Click+=(s,e)=>Arm();buttons.Controls.Add(arm);
  cancel.Text="Cancel pending";cancel.AutoSize=true;cancel.Enabled=false;cancel.Click+=(s,e)=>Cancel();buttons.Controls.Add(cancel);
  
  var exit=new Button{Text="Exit prototype",AutoSize=true};exit.Click+=(s,e)=>Stop(false,false);buttons.Controls.Add(exit);
  layout.Controls.Add(buttons,0,3);
  layout.Controls.Add(new Label{Text="Use the tray icon menu to Open prototype or Exit prototype.",AutoSize=true},0,4);
  main.Controls.Add(layout);
  main.FormClosing+=(s,e)=>{if(!stopping && e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();}};
  menu.Items.Add("Open prototype",null,(s,e)=>Open());
  menu.Items.Add("Cancel pending",null,(s,e)=>Cancel());
  menu.Items.Add("Exit prototype",null,(s,e)=>Stop(true,false));
  tray.Icon=SystemIcons.Information;tray.Text="AcademIQ reminder prototype";
  tray.ContextMenuStrip=menu;tray.DoubleClick+=(s,e)=>Open();
  tray.Visible=true;
  timer.Interval=200;timer.Tick+=(s,e)=>Tick();timer.Start();main.Show();
 }
 void Arm(){
  if(stopping||model.Presented)return;
  if(!firstArm){
   generation=model.Arm(clock.ElapsedMilliseconds,60000);
   firstArm=true;arm.Enabled=false;cancel.Enabled=true;
   status.Text="Click Cancel pending now. The first reminder will not be displayed in this guided test.";
   return;
  }
  if(!Cancelled||replacementArmed)return;
  generation=model.Arm(clock.ElapsedMilliseconds,8000);replacementArmed=true;arm.Enabled=false;
  status.Text="Replacement armed. Find the blue information icon in the tray.";
  cancel.Enabled=false;Hide();
 }
 void Cancel(){
  if(stopping)return;
  if(firstArm&&!replacementArmed&&model.Cancel(generation)){Cancelled=true;cancel.Enabled=false;arm.Text="Arm replacement and hide";arm.Enabled=true;status.Text="First reminder cancelled. Click Arm replacement and hide when ready. After the popup, right-click the tray icon and choose Open prototype, then Exit prototype.";}
 }
 void Hide(){if(stopping)return;main.Hide();Hidden=true;}
 void Open(){
  if(stopping)return;
  OpenRequests++;
  if(main.WindowState==FormWindowState.Minimized)main.WindowState=FormWindowState.Normal;
  main.Show();main.Activate();
  RestoreVisible=main.Visible;RestoreNormal=main.WindowState==FormWindowState.Normal;
  if(Shown&&RestoreVisible&&RestoreNormal)Reopened=true;
  if(Shown&&Dismissed)status.Text="Verified popup dismissal. Right-click the blue tray icon and select Exit prototype to finish.";
 }
 void Tick(){
  if(stopping)return;
  if(clock.ElapsedMilliseconds>=180000){Stop(false,true);return;}
  if(firstArm&&!replacementArmed&&!Cancelled&&clock.ElapsedMilliseconds>=model.Due){Stop(false,true);return;}
  if(!replacementArmed||!model.TakeDue(generation,clock.ElapsedMilliseconds))return;
  arm.Enabled=false;cancel.Enabled=false;status.Text="Popup presentation attempted. Dismiss it, then reopen and exit from the tray.";
  ShownWhileHidden=!main.Visible;
  popup=new ReminderPopup();
  popup.FormClosed+=(s,e)=>{if(!stopping)Dismissed=true;popup=null;};
  popup.Show();Shown=popup.Visible;PopupCount++;
 }
 void Stop(bool fromTray,bool timeout){
  if(stopping)return;
  stopping=true;TimedOut=timeout;ExitFromTray=fromTray;model.Exit();timer.Stop();timer.Dispose();
  if(popup!=null){popup.Close();popup=null;}
  tray.Visible=false;tray.Dispose();menu.Dispose();TrayDisposed=true;
  main.Close();main.Dispose();ExitThread();
 }
 internal string Result(bool admin){
  bool pass=Hidden&&Cancelled&&Shown&&ShownWhileHidden&&PopupCount==1&&Dismissed&&Reopened&&ExitFromTray&&TrayDisposed&&!TimedOut;
  Func<bool,string> b=v=>v?"true":"false";
  return "{\"status\":\""+(pass?"APP_FLOW_COMPLETE":"APP_FLOW_INCOMPLETE")+"\",\"administrator\":"+b(admin)+",\"hidden\":"+b(Hidden)+",\"cancelled\":"+b(Cancelled)+",\"popupVisibleProperty\":"+b(Shown)+",\"shownWhileHidden\":"+b(ShownWhileHidden)+",\"popupCount\":"+PopupCount.ToString(CultureInfo.InvariantCulture)+",\"dismissed\":"+b(Dismissed)+",\"reopened\":"+b(Reopened)+",\"openRequests\":"+OpenRequests.ToString(CultureInfo.InvariantCulture)+",\"restoreVisible\":"+b(RestoreVisible)+",\"restoreNormal\":"+b(RestoreNormal)+",\"exitFromTray\":"+b(ExitFromTray)+",\"trayDisposed\":"+b(TrayDisposed)+",\"timedOut\":"+b(TimedOut)+",\"nativeDeliveryProved\":false}";
 }
}
internal static class Program {
 [STAThread] static int Main(string[] args){
  if(args.Length!=1)return 2;
  try{
   if(args[0]=="--self-test"){
    int n=DemoReminder.SelfTest();
    Console.WriteLine("{\"status\":\"SELFTEST_PASS\",\"checks\":"+n.ToString(CultureInfo.InvariantCulture)+"}");return n==14?0:1;
   }
   if(args[0]!="--demo")return 2;
   bool admin=new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator);
   string root=AppDomain.CurrentDomain.BaseDirectory;
   using(var gate=new FileStream(Path.Combine(root,"demo.started"),FileMode.CreateNew,FileAccess.Write,FileShare.Read)){
    gate.Flush(true);
   }
   Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
   var context=new DemoContext();Application.Run(context);
   string result=context.Result(admin);
   using(var file=new FileStream(Path.Combine(root,"demo-receipt.json"),FileMode.CreateNew,FileAccess.Write,FileShare.Read)){
    byte[] bytes=Encoding.UTF8.GetBytes(result);file.Write(bytes,0,bytes.Length);file.Flush(true);
   }
   Console.WriteLine(result);
   return result.Contains("\"status\":\"APP_FLOW_COMPLETE\"")?0:1;
  }catch(Exception ex){Console.WriteLine("{\"status\":\"STOP\",\"hresult\":\""+ex.HResult.ToString("X8")+"\"}");return 1;}
 }
}
