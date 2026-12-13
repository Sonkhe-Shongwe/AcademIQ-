#nullable enable
// EV-0359 / ADR-049. Read-only native launch admission and guarded entry point.
// Not admitted for target execution until compiled, reviewed, and bound to the exact
// outer controller and independently verified dependency/output inventory.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Xml;
using Windows.ApplicationModel;
using Windows.Management.Deployment;
using Windows.System;

namespace AcademIQ.P4.SdkProbe;

internal sealed record NativeLaunchPlan(
    string TaskName,string TaskXmlSha256,string InventorySha256,
    string ExpectedSid,int ExpectedSession,DateTimeOffset NotBeforeUtc,
    DateTimeOffset DeadlineUtc,string ExeHash,string IconHash,string BootstrapHash,
    bool ObserverReady);

internal static class NativeLaunchAdmission
{
    internal const string TaskPrefix="AcademIQ-P4-Reg049-";
    // Exact Microsoft deployment specification, not a guessed broad name pattern.
    internal const string SingletonFamily="MicrosoftCorporationII.WinAppRuntime.Singleton_8wekyb3d8bbwe";
    internal const string SingletonFullName="MicrosoftCorporationII.WinAppRuntime.Singleton_8002.7.0.0_x64__8wekyb3d8bbwe";
    internal const string Argument="--registration-experiment";
    private const string Executable="AcademIQ.P4.SdkProbe.exe";
    private const string Managed="AcademIQ.P4.SdkProbe.dll";
    private const string Icon="AcademIQ-registration.png";
    private const string Bootstrap="Microsoft.WindowsAppRuntime.Bootstrap.dll";
    private static readonly HashSet<string> ControlFiles=new(StringComparer.OrdinalIgnoreCase)
    {
        "launch.plan.json","output.inventory.json","experiment.claim.json",
        "experiment.claim.json.pending","registration.issue.json","registration.issue.json.pending",
        "experiment.result.json","experiment.result.json.pending","permission.request.json",
        "permission.request.json.pending","permission.response.json","permission.response.json.pending"
    };
    private static bool HashShape(string? s)=>s!=null && s.Length==64 &&
        s.All(c=>(c>='0'&&c<='9')||(c>='A'&&c<='F'));
    private static string Hash(byte[] b)=>Convert.ToHexString(SHA256.HashData(b));
    private static string FileHash(string path)
    {
        using var f=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read);
        return Convert.ToHexString(SHA256.HashData(f));
    }
    internal static bool TaskNameValid(string? name)=>name!=null &&
        name.StartsWith(TaskPrefix,StringComparison.Ordinal) &&
        Guid.TryParseExact(name.Substring(TaskPrefix.Length),"N",out var g) && g!=Guid.Empty;

    // Output inventory keys must be plain relative slash-separated file names.
    // Reject path aliases, reserved control files and ambiguous Windows names.
    internal static bool RelativeFileValid(string? name)
    {
        if(string.IsNullOrWhiteSpace(name)||name.Length>240||name.StartsWith('/')||
           name.Contains('\\')||name.Contains(':')||ControlFiles.Contains(name)) return false;
        foreach(string part in name.Split('/'))
        {
            if(part.Length==0||part=="."||part==".."||part.EndsWith(' ')||part.EndsWith('.')||
               part.IndexOfAny(Path.GetInvalidFileNameChars())>=0) return false;
            string stem=part.Split('.')[0].ToUpperInvariant();
            if(stem is "CON" or "PRN" or "AUX" or "NUL" ||
               (stem.Length==4 && (stem.StartsWith("COM")||stem.StartsWith("LPT")) &&
                 stem[3]>='0'&&stem[3]<='9')) return false;
        }
        return true;
    }

    private static bool TrustedAcl(FileSystemInfo item,string sid,bool protectedRoot)
    {
        if(!SdkRegistrationSession.PlainExistingPath(item)) return false;
        FileSystemSecurity security=item is DirectoryInfo dir?
            dir.GetAccessControl(AccessControlSections.Access|AccessControlSections.Owner):
            ((FileInfo)item).GetAccessControl(AccessControlSections.Access|AccessControlSections.Owner);
        var trusted=new HashSet<string>(StringComparer.Ordinal){sid,"S-1-5-18","S-1-5-32-544"};
        if(security.GetOwner(typeof(SecurityIdentifier)) is not SecurityIdentifier owner||
           !trusted.Contains(owner.Value)||(protectedRoot&&!security.AreAccessRulesProtected))
            return false;
        var rules=security.GetAccessRules(true,true,typeof(SecurityIdentifier));
        bool ownFull=false;
        foreach(FileSystemAccessRule rule in rules)
        {
            if(rule.IdentityReference is not SecurityIdentifier account ||
               !trusted.Contains(account.Value)||rule.AccessControlType!=AccessControlType.Allow) return false;
            if(account.Value==sid && (rule.PropagationFlags&PropagationFlags.InheritOnly)==0 &&
               (rule.FileSystemRights&FileSystemRights.FullControl)==FileSystemRights.FullControl)
                ownFull=true;
        }
        return ownFull;
    }

    private static byte[] ReadPrivate(string path,string sid,int limit)
    {
        if(!TrustedAcl(new FileInfo(path),sid,false)) throw new InvalidOperationException("PRIVATE_FILE_ACL");
        using var f=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read);
        if(f.Length<=0||f.Length>limit) throw new InvalidOperationException("PRIVATE_FILE_SIZE");
        byte[] bytes=new byte[(int)f.Length]; f.ReadExactly(bytes); return bytes;
    }

    private static bool VerifyInventory(string dir,NativeLaunchPlan plan)
    {
        if(!TrustedAcl(new DirectoryInfo(dir),plan.ExpectedSid,true)) return false;
        byte[] bytes=ReadPrivate(Path.Combine(dir,"output.inventory.json"),plan.ExpectedSid,524288);
        if(Hash(bytes)!=plan.InventorySha256) return false;
        using var doc=JsonDocument.Parse(bytes,new JsonDocumentOptions{MaxDepth=2});
        if(doc.RootElement.ValueKind!=JsonValueKind.Object) return false;
        var entries=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        foreach(var item in doc.RootElement.EnumerateObject())
        {
            if(entries.Count>=2048||!RelativeFileValid(item.Name)||
               item.Value.ValueKind!=JsonValueKind.String||!HashShape(item.Value.GetString())||
               !entries.TryAdd(item.Name,item.Value.GetString()!)) return false;
        }
        if(!entries.TryGetValue(Executable,out var exe)||exe!=plan.ExeHash||
           !entries.TryGetValue(Icon,out var icon)||icon!=plan.IconHash||
           !entries.TryGetValue(Bootstrap,out var bootstrap)||bootstrap!=plan.BootstrapHash||
           !entries.ContainsKey(Managed)||!entries.ContainsKey("AcademIQ.P4.SdkProbe.runtimeconfig.json")||
           !entries.ContainsKey("AcademIQ.P4.SdkProbe.deps.json")) return false;
        var remaining=new HashSet<string>(entries.Keys,StringComparer.OrdinalIgnoreCase);
        var pending=new Stack<DirectoryInfo>(); pending.Push(new DirectoryInfo(dir));
        int directories=0,files=0;
        while(pending.Count>0)
        {
            var folder=pending.Pop();
            if(++directories>2048||!TrustedAcl(folder,plan.ExpectedSid,folder.FullName==dir)) return false;
            foreach(var item in folder.EnumerateFileSystemInfos())
            {
                if(item is DirectoryInfo sub)
                {
                    if(!TrustedAcl(sub,plan.ExpectedSid,false)) return false;
                    pending.Push(sub); continue;
                }
                if(item is not FileInfo file||++files>2064||!TrustedAcl(file,plan.ExpectedSid,false)) return false;
                string rel=Path.GetRelativePath(dir,file.FullName).Replace('\\','/');
                if(ControlFiles.Contains(rel)) continue;
                if(!remaining.Remove(rel)||FileHash(file.FullName)!=entries[rel]) return false;
            }
        }
        return remaining.Count==0;
    }

    private static bool ExactPackage(Package p,string family,string full,bool framework)
    {
        return string.Equals(p.Id.FamilyName,family,StringComparison.Ordinal)&&
            string.Equals(p.Id.FullName,full,StringComparison.Ordinal)&&
            p.Id.PublisherId=="8wekyb3d8bbwe"&&p.Id.Architecture==ProcessorArchitecture.X64&&
            p.IsFramework==framework&&!p.IsResourcePackage&&!p.IsBundle&&!p.IsDevelopmentMode&&
            p.Status.VerifyIsOK()&&
            (p.SignatureKind==PackageSignatureKind.Store||p.SignatureKind==PackageSignatureKind.System);
    }
    // Actual same-user readback. No package activation, deployment API or installation.
    // Presence/status are prerequisites, not proof of successful COM activation.
    private static bool PlatformPrerequisites()
    {
        var pm=new PackageManager();
        bool Check(string family,string full,bool framework)
        {
            int exact=0;
            foreach(var p in pm.FindPackagesForUser("",family))
            {
                if(ExactPackage(p,family,full,framework)) exact++;
            }
            return exact==1;
        }
        return Check(RuntimeAdmissionChecks.Family,RuntimeAdmissionChecks.FullName,true)&&
            Check(SingletonFamily,SingletonFullName,false);
    }

    private static string NormalizeSid(string value)=>value.StartsWith("S-1-",StringComparison.Ordinal)?
        new SecurityIdentifier(value).Value:
        ((SecurityIdentifier)new NTAccount(value).Translate(typeof(SecurityIdentifier))).Value;

    // Independent readback of the sole task's complete XML hash and critical fields.
    // Read-only COM use; the outer elevated controller owns creation and exact cleanup.
    private static bool TaskMatches(string dir,NativeLaunchPlan p)
    {
        Type? serviceType=Type.GetTypeFromProgID("Schedule.Service",false);
        if(serviceType==null) return false;
        dynamic svc=Activator.CreateInstance(serviceType)!;
        try
        {
            svc.Connect();
            dynamic folder=svc.GetFolder("\\");
            dynamic task=folder.GetTask(p.TaskName);
            if(Hash(Encoding.UTF8.GetBytes((string)task.Xml))!=p.TaskXmlSha256) return false;
            dynamic def=task.Definition; dynamic settings=def.Settings;
            if((int)def.Actions.Count!=1||(int)def.Triggers.Count!=1||
                (int)def.Principal.RunLevel!=0||(int)def.Principal.LogonType!=3||
                NormalizeSid((string)def.Principal.UserId)!=p.ExpectedSid||
                !(bool)settings.Enabled||(bool)settings.AllowDemandStart||
                (bool)settings.StartWhenAvailable||(bool)settings.WakeToRun||
                (int)settings.MultipleInstances!=2||(int)settings.RestartCount!=0||
                XmlConvert.ToTimeSpan((string)settings.ExecutionTimeLimit)!=TimeSpan.FromMinutes(3)||
                XmlConvert.ToTimeSpan((string)settings.DeleteExpiredTaskAfter)!=TimeSpan.FromMinutes(5))
                return false;
            dynamic a=def.Actions.Item(1); dynamic t=def.Triggers.Item(1);
            var start=DateTimeOffset.Parse((string)t.StartBoundary).ToUniversalTime();
            var end=DateTimeOffset.Parse((string)t.EndBoundary).ToUniversalTime();
            return (int)a.Type==0&&(int)t.Type==1&&(bool)t.Enabled&&
                string.Equals((string)a.Path,Path.Combine(dir,Executable),StringComparison.OrdinalIgnoreCase)&&
                (string)a.Arguments==Argument&&
                string.Equals((string)a.WorkingDirectory,dir,StringComparison.OrdinalIgnoreCase)&&
                start==p.NotBeforeUtc&&end==p.NotBeforeUtc.AddSeconds(30);
        }
        finally { if(Marshal.IsComObject(svc)) Marshal.FinalReleaseComObject(svc); }
    }

    internal static int Run()
    {
        // No success path is exposed by a mere CLI flag. The verified launcher must
        // stage the protected plan and exact task, and separately prove output provenance.
        if(!RuntimeAdmissionChecks.LimitedInteractiveToken()||
           !RuntimeAdmissionChecks.UnpackagedIdentity()||
           !RuntimeAdmissionChecks.ModernRouteAvailable()) return 65;
        string? exe=Environment.ProcessPath;
        if(exe==null||Path.GetFileName(exe)!=Executable) return 65;
        string dir=Path.GetDirectoryName(exe)!;
        using var user=WindowsIdentity.GetCurrent();
        using var process=Process.GetCurrentProcess();
        string sid=user.User?.Value??"";
        if(sid.Length==0||!TrustedAcl(new DirectoryInfo(dir),sid,true)) return 65;
        byte[] raw=ReadPrivate(Path.Combine(dir,"launch.plan.json"),sid,8192);
        using(var doc=JsonDocument.Parse(raw,new JsonDocumentOptions{MaxDepth=2}))
        {
            if(doc.RootElement.ValueKind!=JsonValueKind.Object) return 65;
            var keys=new HashSet<string>(StringComparer.Ordinal){
                "TaskName","TaskXmlSha256","InventorySha256","ExpectedSid","ExpectedSession",
                "NotBeforeUtc","DeadlineUtc","ExeHash","IconHash","BootstrapHash","ObserverReady"};
            foreach(var p in doc.RootElement.EnumerateObject()) if(!keys.Remove(p.Name)) return 65;
            if(keys.Count!=0) return 65;
        }
        var plan=JsonSerializer.Deserialize<NativeLaunchPlan>(raw,new JsonSerializerOptions{
            UnmappedMemberHandling=JsonUnmappedMemberHandling.Disallow});
        if(plan==null||!TaskNameValid(plan.TaskName)||plan.ExpectedSid!=sid||
           plan.ExpectedSession!=process.SessionId||!plan.ObserverReady||
           plan.NotBeforeUtc.Offset!=TimeSpan.Zero||plan.DeadlineUtc.Offset!=TimeSpan.Zero||
           plan.DeadlineUtc-plan.NotBeforeUtc!=TimeSpan.FromMinutes(3)||
           DateTimeOffset.UtcNow<plan.NotBeforeUtc||DateTimeOffset.UtcNow>plan.NotBeforeUtc.AddSeconds(30)||
           !new[]{plan.TaskXmlSha256,plan.InventorySha256,plan.ExeHash,plan.IconHash,plan.BootstrapHash}.All(HashShape))
            return 65;
        bool Verify()=>VerifyInventory(dir,plan)&&TaskMatches(dir,plan)&&PlatformPrerequisites();
        if(!Verify()) return 65;
        var attempt=new RegistrationAttemptPlan(dir,sid,process.SessionId,
            plan.NotBeforeUtc,plan.DeadlineUtc,plan.ExeHash,plan.IconHash,plan.BootstrapHash);
        return RegistrationExperiment.Run(attempt,Verify)?0:66;
    }

    internal static int SelfTest()
    {
        string name=TaskPrefix+"0123456789abcdef0123456789abcdef";
        bool[] tests={
            TaskNameValid(name),!TaskNameValid(name+"extra"),!TaskNameValid("Other-"+Guid.NewGuid().ToString("N")),
            !TaskNameValid(TaskPrefix+new string('0',32)),
            RelativeFileValid("AcademIQ.P4.SdkProbe.dll"),RelativeFileValid("runtimes/win-x64/native/a.dll"),
            !RelativeFileValid("../a.dll"),!RelativeFileValid("C:/a.dll"),
            !RelativeFileValid("a\\b.dll"),!RelativeFileValid("launch.plan.json"),
            !RelativeFileValid("a/CON.dll"),!RelativeFileValid("a//b.dll"),
            !RelativeFileValid("a/b.dll."),!RelativeFileValid("a/b.dll ")
        };
        foreach(bool pass in tests) if(!pass) throw new InvalidOperationException("NATIVE_ADMISSION_SELFTEST_FAILED");
        return tests.Length;
    }
}
