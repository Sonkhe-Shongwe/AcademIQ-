#nullable enable
// EV-0356 / ADR-049. Bounded independent owner observation exchange.
// The owner reads Windows Settings, never changes a switch. Outer launcher must
// establish private attempt directory ACL and actual same-user/session custody.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading;

namespace AcademIQ.P4.SdkProbe;

internal static class PrivateAttemptFiles
{
    internal static bool Absent(string path)
    {
        try { _=File.GetAttributes(path); return false; }
        catch(FileNotFoundException) { return true; }
        // Missing or inaccessible parent is not sufficient proof of absence.
    }
    internal static void CreateJson(string path, object data)
    {
        string pending=path+".pending";
        byte[] bytes=JsonSerializer.SerializeToUtf8Bytes(data);
        if(bytes.Length>4096 || !Absent(path) || !Absent(pending))
            throw new InvalidOperationException("RECEIPT_COLLISION_OR_SIZE");
        using(var f=new FileStream(pending,FileMode.CreateNew,FileAccess.Write,FileShare.None))
        { f.Write(bytes); f.Flush(true); }
        File.Move(pending,path,false);
    }
}

internal sealed class PermissionExchange
{
    private readonly string directory;
    private readonly DateTimeOffset deadlineUtc;
    private bool issued;
    internal PermissionExchange(string directory,DateTimeOffset deadlineUtc)
    { this.directory=directory; this.deadlineUtc=deadlineUtc; }

    internal IndependentPermission Read(string identity,string displayName)
    {
        if(issued) throw new InvalidOperationException("PERMISSION_EXCHANGE_ALREADY_ISSUED");
        issued=true;
        if(!SdkRegistrationSession.PlainExistingPath(new DirectoryInfo(directory)))
            return IndependentPermission.Unknown;
        string request=Path.Combine(directory,"permission.request.json");
        string response=Path.Combine(directory,"permission.response.json");
        if(!PrivateAttemptFiles.Absent(response) || !PrivateAttemptFiles.Absent(response+".pending"))
            return IndependentPermission.Unknown;
        string challenge=Guid.NewGuid().ToString("N");
        var watch=Stopwatch.StartNew();
        PrivateAttemptFiles.CreateJson(request,new { identity,displayName,challenge,
            instructions="Read System > Notifications. Do not change any setting." });
        while(watch.Elapsed<TimeSpan.FromSeconds(90) && DateTimeOffset.UtcNow<deadlineUtc)
        {
            if(!PrivateAttemptFiles.Absent(response))
            {
                if(!SdkRegistrationSession.PlainExistingPath(new FileInfo(response)))
                    return IndependentPermission.Unknown;
                using var f=new FileStream(response,FileMode.Open,FileAccess.Read,FileShare.Read);
                if(f.Length<=0 || f.Length>4096) return IndependentPermission.Unknown;
                byte[] bytes=new byte[(int)f.Length];
                f.ReadExactly(bytes);
                return Parse(bytes,identity,displayName,challenge);
            }
            Thread.Sleep(200);
        }
        return IndependentPermission.Unknown;
    }
    private static ObservedSwitch ParseSwitch(string? value) => value switch
    { "On"=>ObservedSwitch.On,"Off"=>ObservedSwitch.Off,_=>ObservedSwitch.Unknown };

    internal static IndependentPermission Parse(byte[] bytes,string identity,string name,string challenge)
    {
        try
        {
            using var doc=JsonDocument.Parse(bytes,new JsonDocumentOptions{MaxDepth=3});
            var obj=doc.RootElement;
            if(obj.ValueKind!=JsonValueKind.Object) return IndependentPermission.Unknown;
            var expected=new HashSet<string>(StringComparer.Ordinal){
                "identity","challenge","observedDisplayName","exactMatches","global","sender"};
            foreach(var item in obj.EnumerateObject())
                if(!expected.Remove(item.Name)) return IndependentPermission.Unknown;
            if(expected.Count!=0 || obj.GetProperty("identity").GetString()!=identity ||
               obj.GetProperty("challenge").GetString()!=challenge)
                return IndependentPermission.Unknown;
            return PermissionObservation.Evaluate(identity,name,
                obj.GetProperty("observedDisplayName").GetString()??"",
                obj.GetProperty("exactMatches").GetInt32(),true,
                ParseSwitch(obj.GetProperty("global").GetString()),
                ParseSwitch(obj.GetProperty("sender").GetString()));
        }
        catch(JsonException) { return IndependentPermission.Unknown; }
        catch(InvalidOperationException) { return IndependentPermission.Unknown; }
        catch(FormatException) { return IndependentPermission.Unknown; }
    }

    internal static int SelfTest()
    {
        const string id="AcademIQ.P4.Reg049.0123456789abcdef0123456789abcdef";
        const string name="AcademIQ registration feasibility 0123456789abcdef0123456789abcdef";
        const string nonce="abcdef0123456789abcdef0123456789";
        byte[] Make(string c=nonce,string n=name,int count=1,string g="On",string a="On") =>
            JsonSerializer.SerializeToUtf8Bytes(new { identity=id,challenge=c,
                observedDisplayName=n,exactMatches=count,global=g,sender=a });
        IndependentPermission Eval(byte[] b)=>Parse(b,id,name,nonce);
        bool[] tests={
            Eval(Make())==IndependentPermission.Enabled,
            Eval(Make(c:"other"))==IndependentPermission.Unknown,
            Eval(Make(n:"other"))==IndependentPermission.Unknown,
            Eval(Make(count:2))==IndependentPermission.Unknown,
            Eval(Make(a:"Off"))==IndependentPermission.Disabled,
            Eval(Make(g:"unknown"))==IndependentPermission.Unknown,
            Eval(Encoding.UTF8.GetBytes("{}"))==IndependentPermission.Unknown,
            Eval(Encoding.UTF8.GetBytes("invalid"))==IndependentPermission.Unknown,
            Eval(Encoding.UTF8.GetBytes("{\"identity\":\"a\",\"identity\":\"b\"}"))==IndependentPermission.Unknown
        };
        foreach(bool pass in tests) if(!pass) throw new InvalidOperationException("PERMISSION_EXCHANGE_SELFTEST_FAILED");
        return tests.Length;
    }
}
