// Bounded source-only Windows surface. No startup, registration or settings changes.
// The trusted host owns consent, notification policy and journal settlement.
using System;
using System.Drawing;
using System.Windows.Forms;
internal sealed class TraySurface : IDisposable {
 readonly Form window;
 readonly NotifyIcon icon;
 readonly ContextMenuStrip menu;
 readonly Action reopenRequested, closeMainRequested, exitRequested;
 bool disposed,transitioning;
 string state="VISIBLE";
 internal TraySurface(Form window, Icon appIcon, Action reopenRequested, Action closeMainRequested, Action exitRequested){
  if(window==null||appIcon==null||reopenRequested==null||closeMainRequested==null||exitRequested==null||!window.IsHandleCreated||window.InvokeRequired||!window.Visible)throw new ArgumentException("TRAY_PROFILE");
  this.window=window;this.reopenRequested=reopenRequested;this.closeMainRequested=closeMainRequested;this.exitRequested=exitRequested;
  menu=new ContextMenuStrip();
  menu.Items.Add("Open AcademIQ",null,(s,e)=>Request(this.reopenRequested));
  menu.Items.Add("Exit AcademIQ",null,(s,e)=>Request(this.exitRequested));
  icon=new NotifyIcon{Icon=appIcon,Text="AcademIQ",ContextMenuStrip=menu,Visible=false};
  icon.DoubleClick+=(s,e)=>Request(this.reopenRequested);
  window.FormClosing+=OnClosing;
 }
 void Request(Action action){if(!disposed&&!transitioning)action();}
 void OnClosing(object sender,FormClosingEventArgs e){
  if(disposed||transitioning||e.CloseReason!=CloseReason.UserClosing)return;
  e.Cancel=true;Request(closeMainRequested);
 }
 // Test-only copy: invoke the real owned form/menu event handlers on their UI thread.
 internal void DriveOwnedControl(string action){
  if(disposed||transitioning||window.InvokeRequired)throw new InvalidOperationException("AUTO_CONTROL");
  if(action=="CLOSE_MAIN"&&state=="VISIBLE")window.Close();
  else if(action=="REOPEN"&&state=="HIDDEN")menu.Items[0].PerformClick();
  else if(action=="EXIT"&&state=="HIDDEN")menu.Items[1].PerformClick();
  else throw new InvalidOperationException("AUTO_STATE");
 }
 // Only the trusted host calls this after deciding consent and effect settlement.
 internal string Transition(string from,string to){
  if(disposed||transitioning||window.InvokeRequired||from!=state)return "UNCONFIRMED";
  if(!((from=="VISIBLE"&&to=="HIDDEN")||(from=="HIDDEN"&&to=="VISIBLE")||((from=="VISIBLE"||from=="HIDDEN")&&to=="EXITED")))return "UNCONFIRMED";
  transitioning=true;
  try{
   if(to=="HIDDEN"){icon.Visible=true;window.Hide();if(window.Visible||!icon.Visible)return "UNCONFIRMED";}
   else if(to=="VISIBLE"){window.Show();if(window.WindowState==FormWindowState.Minimized)window.WindowState=FormWindowState.Normal;if(!window.Visible)return "UNCONFIRMED";icon.Visible=false;}
   else {icon.Visible=false;window.Hide();if(window.Visible||icon.Visible)return "UNCONFIRMED";}
   state=to;return state;
  }catch{return "UNCONFIRMED";}finally{transitioning=false;}
 }
 // Owner of the application loop must exit only after trusted host settlement.
 public void Dispose(){if(disposed)return;if(window.InvokeRequired)throw new InvalidOperationException("TRAY_THREAD");disposed=true;window.FormClosing-=OnClosing;icon.Visible=false;icon.Dispose();menu.Dispose();}
}
