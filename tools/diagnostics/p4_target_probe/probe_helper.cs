// EV-0303 isolated, one-shot feasibility executable. No academic data or live worker access.
// Generated constants are restricted to validated SID, session number and random hex identity.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Security.Principal;
using System.Text;

internal static class Probe {
 const string Sid = "@SID@";
 const int Session = @SESSION@;
 const string AppId = "AcademIQ.P4.Probe.@NONCE@";
 static readonly string Dir = AppDomain.CurrentDomain.BaseDirectory;
 static string PathFor(string n) { return Path.Combine(Dir,n); }
 [DllImport("kernel32.dll")] static extern uint WTSGetActiveConsoleSessionId();
 [DllImport("advapi32.dll",SetLastError=true)] static extern bool GetTokenInformation(IntPtr token,int kind,out int value,int length,out int returned);
 [DllImport("shell32.dll", CharSet=CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string id);
 [DllImport("ole32.dll")] static extern int PropVariantClear(ref Variant v);
 [StructLayout(LayoutKind.Sequential)] struct Key { public Guid fmtid; public uint pid; }
 [StructLayout(LayoutKind.Explicit,Size=24)] struct Variant {
  [FieldOffset(0)] public ushort vt;
  [FieldOffset(8)] public IntPtr value;
 }
 [ComImport,Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Store {
  void GetCount(out uint n); void GetAt(uint n,out Key k);
  void GetValue(ref Key k,out Variant v); void SetValue(ref Key k,ref Variant v); void Commit();
 }
 [ComImport,Guid("000214F9-0000-0000-C000-000000000046"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Link {
  void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder p,int n,IntPtr fd,uint flags);
  void GetIDList(out IntPtr p); void SetIDList(IntPtr p);
  void GetDescription([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder p,int n);
  void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string p);
  void GetWorkingDirectory([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder p,int n);
  void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string p);
  void GetArguments([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder p,int n);
  void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string p);
  void GetHotkey(out short h); void SetHotkey(short h);
  void GetShowCmd(out int n); void SetShowCmd(int n);
  void GetIconLocation([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder p,int n,out int i);
  void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string p,int i);
  void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string p,uint flags);
  void Resolve(IntPtr hwnd,uint flags);
  void SetPath([MarshalAs(UnmanagedType.LPWStr)] string p);
 }
 static void Require(bool ok) { if(!ok) throw new InvalidOperationException(); }
 static bool Admin() { return new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator); }
 static void Identity(bool admin) {
  using(WindowsIdentity identity=WindowsIdentity.GetCurrent()) {
   int elevated,returned;
   Require(GetTokenInformation(identity.Token,20,out elevated,4,out returned) && returned==4 && (elevated!=0)==admin);
   Require(identity.User.Value==Sid && Process.GetCurrentProcess().SessionId==Session &&
    WTSGetActiveConsoleSessionId()==(uint)Session && Session>0 && Admin()==admin);
  }
 }
 static Key AppKey() { return new Key{fmtid=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),pid=5}; }
 static void StageLink() {
  Identity(true); string path=PathFor("identity.lnk"); Require(!File.Exists(path));
  object shell=Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046")));
  try {
   Link link=(Link)shell; link.SetPath(PathFor("AcademIQ.P4.Probe.exe"));link.SetWorkingDirectory(Dir);
   link.SetDescription("AcademIQ isolated notification feasibility test");link.SetArguments("");
   Store store=(Store)shell; Key key=AppKey(); Variant v=new Variant{vt=31,value=Marshal.StringToCoTaskMemUni(AppId)};
   try{store.SetValue(ref key,ref v);store.Commit();}finally{PropVariantClear(ref v);}
   ((IPersistFile)shell).Save(path,true);
  }finally{Marshal.FinalReleaseComObject(shell);}
  VerifyLink();
 }
 static void VerifyLink() {
  Identity(true); object shell=Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046")));
  try {
   ((IPersistFile)shell).Load(PathFor("identity.lnk"),0);
   Key key=AppKey();Variant v;((Store)shell).GetValue(ref key,out v);
   try{Require(v.vt==31 && Marshal.PtrToStringUni(v.value)==AppId);}finally{PropVariantClear(ref v);}
   StringBuilder path=new StringBuilder(32768),args=new StringBuilder(1024);
   ((Link)shell).GetPath(path,path.Capacity,IntPtr.Zero,4);((Link)shell).GetArguments(args,args.Capacity);
   Require(String.Equals(path.ToString(),PathFor("AcademIQ.P4.Probe.exe"),StringComparison.OrdinalIgnoreCase)&&args.Length==0);
  }finally{Marshal.FinalReleaseComObject(shell);}
 }
 static Type Win(string name) {return Type.GetType(name+", Windows, ContentType=WindowsRuntime",true);}
 static void CheckApi(){
  Type m=Win("Windows.UI.Notifications.ToastNotificationManager"),n=Win("Windows.UI.Notifications.ToastNotifier"),
   t=Win("Windows.UI.Notifications.ToastNotification"),x=Win("Windows.Data.Xml.Dom.XmlDocument");
  Require(m.GetMethod("CreateToastNotifier",new Type[]{typeof(string)})!=null && n.GetMethod("Show",new Type[]{t})!=null &&
   n.GetProperty("Setting")!=null && t.GetConstructor(new Type[]{x})!=null && x.GetMethod("LoadXml",new Type[]{typeof(string)})!=null &&
   t.GetProperty("ExpirationTime")!=null && t.GetProperty("Tag")!=null && t.GetProperty("Group")!=null);
 }
 static void Once(string file,string value) {
  using(FileStream f=new FileStream(PathFor(file),FileMode.CreateNew,FileAccess.Write,FileShare.Read))
   using(StreamWriter w=new StreamWriter(f,new UTF8Encoding(false))) {w.WriteLine(value);}
 }
 static bool WithinWindow() {
  string[] lines=File.ReadAllLines(PathFor("delivery-window.txt"));long start,end;
  return lines.Length==2 && Int64.TryParse(lines[0],out start) && Int64.TryParse(lines[1],out end) &&
   start>0 && end>start && end-start<=TimeSpan.FromSeconds(30).Ticks &&
   DateTime.UtcNow.Ticks>=start && DateTime.UtcNow.Ticks<=end;
 }
 static int Deliver() {
  Identity(false); Require(WithinWindow());
  Once("delivery.claim","LIMITED "+DateTime.UtcNow.Ticks);
  try {
   CheckApi();Marshal.ThrowExceptionForHR(SetCurrentProcessExplicitAppUserModelID(AppId));
   Type m=Win("Windows.UI.Notifications.ToastNotificationManager"),n=Win("Windows.UI.Notifications.ToastNotifier"),
    t=Win("Windows.UI.Notifications.ToastNotification"),x=Win("Windows.Data.Xml.Dom.XmlDocument");
   object notifier=m.GetMethod("CreateToastNotifier",new Type[]{typeof(string)}).Invoke(null,new object[]{AppId});
   string setting=n.GetProperty("Setting").GetValue(notifier,null).ToString();
   if(setting!="Enabled"){Once("delivery.result","NOT_ENABLED");return 21;}
   object xml=Activator.CreateInstance(x);
   x.GetMethod("LoadXml",new Type[]{typeof(string)}).Invoke(xml,new object[]{"<toast><visual><binding template=\"ToastGeneric\"><text>AcademIQ test</text><text>Synthetic notification feasibility test.</text></binding></visual><audio silent=\"true\"/></toast>"});
   object toast=Activator.CreateInstance(t,new object[]{xml});
   t.GetProperty("Tag").SetValue(toast,"p4-probe",null);t.GetProperty("Group").SetValue(toast,"p4-probe",null);
   t.GetProperty("ExpirationTime").SetValue(toast,DateTimeOffset.UtcNow.AddSeconds(30),null);
   Require(WithinWindow());
   n.GetMethod("Show",new Type[]{t}).Invoke(notifier,new object[]{toast});
   Once("delivery.result","SHOW_RETURNED");return 0;
  }catch(Exception e){Once("delivery.result","UNKNOWN "+e.HResult.ToString("X8"));return 22;}
 }
 [STAThread] static int Main(string[] args) {
  if(args.Length!=1)return 20; // Clicking the shortcut is inert.
  try {
   switch(args[0]){
    case "preflight":Identity(true);CheckApi();return 0;
    case "stage":StageLink();return 0;
    case "cancel-sentinel":Identity(false);Once("cancel.started","UNEXPECTED_START "+DateTime.UtcNow.Ticks);return 23;
    case "deliver":return Deliver();
    default:return 20;
   }
  }catch(Exception e){Console.Error.WriteLine("STOP "+e.HResult.ToString("X8"));return 24;}
 }
}
