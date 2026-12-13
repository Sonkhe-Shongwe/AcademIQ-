// EV-0332 / ADR-047 instrumented, one-shot feasibility executable. No academic data or live worker access.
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
 const string AppId = "AcademIQ.P4.SettingsProbe.@NONCE@";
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
   int elevationType,typeSize;
   Require(GetTokenInformation(identity.Token,18,out elevationType,4,out typeSize) && typeSize==4 && elevationType==(admin?2:3));
   Require(identity.User.Value==Sid && Process.GetCurrentProcess().SessionId==Session &&
    WTSGetActiveConsoleSessionId()==(uint)Session && Session>0 && Admin()==admin);
  }
 }
 static Key AppKey() { return new Key{fmtid=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),pid=5}; }
 static void StageLink() {
  Identity(true); string path=PathFor("identity.lnk"); Require(!File.Exists(path));
  object shell=Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046")));
  try {
   Link link=(Link)shell; link.SetPath(PathFor("AcademIQ.P4.SettingsProbe.exe"));link.SetWorkingDirectory(Dir);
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
   Require(String.Equals(path.ToString(),PathFor("AcademIQ.P4.SettingsProbe.exe"),StringComparison.OrdinalIgnoreCase)&&args.Length==0);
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
 static string ErrorKind(Exception e) {
  if(e is TargetInvocationException)return "REFLECTION";
  if(e is COMException)return "COM";
  if(e is UnauthorizedAccessException)return "ACCESS";
  if(e is InvalidOperationException)return "INVALID";
  if(e is ArgumentException)return "ARGUMENT";
  if(e is System.IO.IOException)return "IO";
  if(e is System.Runtime.InteropServices.ExternalException)return "EXTERNAL";
  return "OTHER";
 }
 static string ErrorChain(Exception e) {
  StringBuilder b=new StringBuilder("CHAIN ");
  for(int i=0;i<4 && e!=null;i++,e=e.InnerException){
   if(i>0)b.Append(",");
   b.Append(ErrorKind(e)).Append(":").Append(e.HResult.ToString("X8"));
  }
  return b.ToString();
 }
 static string SettingCode(string setting) {
  switch(setting){
   case "Enabled":return "ENABLED";
   case "DisabledForApplication":return "DISABLED_APP";
   case "DisabledForUser":return "DISABLED_USER";
   case "DisabledByGroupPolicy":return "DISABLED_POLICY";
   case "DisabledByManifest":return "DISABLED_MANIFEST";
   default:return "UNKNOWN";
  }
 }
 static void InstrumentationSelfTest() {
  Exception leaf=new COMException("synthetic private marker",unchecked((int)0x80070490));
  Exception outer=new TargetInvocationException(leaf);
  Require(ErrorChain(outer)=="CHAIN REFLECTION:80131604,COM:80070490");
  Require(ErrorChain(leaf)=="CHAIN COM:80070490");
  Require(ErrorChain(new TargetInvocationException(new TargetInvocationException(new TargetInvocationException(new TargetInvocationException(leaf)))))=="CHAIN REFLECTION:80131604,REFLECTION:80131604,REFLECTION:80131604,REFLECTION:80131604");
  Require(SettingCode("Enabled")=="ENABLED");
  Require(SettingCode("DisabledForApplication")=="DISABLED_APP" && SettingCode("DisabledForUser")=="DISABLED_USER");
  Require(SettingCode("DisabledByGroupPolicy")=="DISABLED_POLICY" && SettingCode("DisabledByManifest")=="DISABLED_MANIFEST");
  Require(SettingCode("unrecognized")=="UNKNOWN" && SettingCode(null)=="UNKNOWN");
 }
 static void Step(ref int stage,int next) {
  stage=next;
  Once("delivery.stage."+next.ToString("00",System.Globalization.CultureInfo.InvariantCulture),"ENTERED");
 }
 static bool ReadWindow(out long start,out long end) {
  start=0;end=0;
  string[] lines=File.ReadAllLines(PathFor("delivery-window.txt"));
  return lines.Length==2 && Int64.TryParse(lines[0],out start) && Int64.TryParse(lines[1],out end) &&
   start>0 && end>start && end-start<=TimeSpan.FromSeconds(30).Ticks;
 }
 static int Deliver() {
  int stage=31;
  try {
   Once("delivery.entry","ENTERED"); // exclusive first-entry and duplicate guard
   Step(ref stage,32);
   using(WindowsIdentity identity=WindowsIdentity.GetCurrent()) {
    int elevated,returned;
    Require(GetTokenInformation(identity.Token,20,out elevated,4,out returned) && returned==4);
    Step(ref stage,33);
    bool adminRole=Admin(); int elevationType,typeSize;
    Require(GetTokenInformation(identity.Token,18,out elevationType,4,out typeSize) && typeSize==4);
    Once("delivery.token",String.Format(System.Globalization.CultureInfo.InvariantCulture,"TOKEN {0} {1} {2}",elevated==0?0:1,adminRole?1:0,elevationType));
    Require(elevated==0 && !adminRole && elevationType==3);
    Step(ref stage,34);Require(identity.User.Value==Sid);
    Step(ref stage,35);Require(Process.GetCurrentProcess().SessionId==Session && Session>0);
    Step(ref stage,36);Require(WTSGetActiveConsoleSessionId()==(uint)Session);
   }
   Step(ref stage,37);
   long start,end;Require(ReadWindow(out start,out end));
   Step(ref stage,38);Require(DateTime.UtcNow.Ticks>=start && DateTime.UtcNow.Ticks<=end);
   Step(ref stage,39);Once("delivery.claim","LIMITED "+DateTime.UtcNow.Ticks);
   Step(ref stage,40);CheckApi();
   Step(ref stage,41);Marshal.ThrowExceptionForHR(SetCurrentProcessExplicitAppUserModelID(AppId));
   Step(ref stage,42);
   Type m=Win("Windows.UI.Notifications.ToastNotificationManager"),n=Win("Windows.UI.Notifications.ToastNotifier"),
    t=Win("Windows.UI.Notifications.ToastNotification"),x=Win("Windows.Data.Xml.Dom.XmlDocument");
   object notifier=m.GetMethod("CreateToastNotifier",new Type[]{typeof(string)}).Invoke(null,new object[]{AppId});
   Step(ref stage,43);
   object settingValue=n.GetProperty("Setting").GetValue(notifier,null);
   string setting=SettingCode(settingValue==null?null:settingValue.ToString());
   Once("delivery.setting",setting);
   if(setting!="ENABLED"){Once("delivery.result","NOT_ENABLED");return 21;}
   Step(ref stage,44);
   object xml=Activator.CreateInstance(x);
   x.GetMethod("LoadXml",new Type[]{typeof(string)}).Invoke(xml,new object[]{"<toast><visual><binding template=\"ToastGeneric\"><text>AcademIQ EV-0332 test</text><text>Synthetic native notification. Code R332.</text></binding></visual><audio silent=\"true\"/></toast>"});
   object toast=Activator.CreateInstance(t,new object[]{xml});
   t.GetProperty("Tag").SetValue(toast,"p4-probe",null);t.GetProperty("Group").SetValue(toast,"p4-probe",null);
   t.GetProperty("ExpirationTime").SetValue(toast,DateTimeOffset.UtcNow.AddSeconds(30),null);
   Step(ref stage,45);Require(DateTime.UtcNow.Ticks>=start && DateTime.UtcNow.Ticks<=end);
   Step(ref stage,46);Require(DateTime.UtcNow.Ticks>=start && DateTime.UtcNow.Ticks<=end);
   n.GetMethod("Show",new Type[]{t}).Invoke(notifier,new object[]{toast});
   stage=47;Once("delivery.show-returned","SHOW_RETURNED");
   Step(ref stage,48);Once("delivery.result","SHOW_RETURNED");
   return 0;
  }catch(Exception e){
   try{Once("delivery.failure","STAGE "+stage.ToString("00",System.Globalization.CultureInfo.InvariantCulture)+" "+e.HResult.ToString("X8"));}catch{}
   try{Once("delivery.error-chain",ErrorChain(e));}catch{}
   return stage;
  }
 }
 [STAThread] static int Main(string[] args) {
  if(args.Length!=1)return 20; // Clicking the shortcut is inert.
  try {
   switch(args[0]){
    case "preflight":Identity(true);CheckApi();InstrumentationSelfTest();Once("instrumentation.selftest","PASS_7");return 0;
    case "stage":StageLink();return 0;
    case "deliver":return Deliver();
    default:return 20;
   }
  }catch(Exception e){Console.Error.WriteLine("STOP "+e.HResult.ToString("X8"));return 24;}
 }
}
