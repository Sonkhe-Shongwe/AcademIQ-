using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;

[assembly: AssemblyTitle("AcademIQ")]
[assembly: AssemblyDescription("AcademIQ — Offline-first Academic Operating Environment")]
[assembly: AssemblyProduct("AcademIQ")]
[assembly: AssemblyCompany("AcademIQ")]

namespace AcademIQPackaging
{
    internal static class Program
    {
        private static string JsonEscape(string value)
        {
            if (value == null) return "null";
            return "\"" + value
                .Replace("\\", "\\\\")
                .Replace("\"", "\\\"")
                .Replace("\r", "\\r")
                .Replace("\n", "\\n")
                .Replace("\t", "\\t") + "\"";
        }

        private static string ArgEscape(string arg)
        {
            if (string.IsNullOrEmpty(arg)) return "\"\"";
            if (!Regex.IsMatch(arg, @"[\s""\\]")) return arg;
            var sb = new StringBuilder();
            sb.Append('"');
            int backslashes = 0;
            foreach (char ch in arg)
            {
                if (ch == '\\')
                {
                    backslashes++;
                }
                else if (ch == '"')
                {
                    sb.Append('\\', backslashes * 2 + 1);
                    sb.Append('"');
                    backslashes = 0;
                }
                else
                {
                    if (backslashes > 0)
                    {
                        sb.Append('\\', backslashes);
                        backslashes = 0;
                    }
                    sb.Append(ch);
                }
            }
            if (backslashes > 0) sb.Append('\\', backslashes * 2);
            sb.Append('"');
            return sb.ToString();
        }

        private static int Main(string[] args)
        {
            string exeDir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location) ?? Environment.CurrentDirectory;
            string manifestPath = Path.Combine(exeDir, "app-manifest.json");
            string version = "unknown";
            int schemaVersion = 18;

            if (File.Exists(manifestPath))
            {
                string raw = File.ReadAllText(manifestPath, Encoding.UTF8);
                Match vm = Regex.Match(raw, "\"appVersion\"\\s*:\\s*\"([^\"]+)\"");
                if (vm.Success) version = vm.Groups[1].Value;
                Match sm = Regex.Match(raw, "\"schemaVersion\"\\s*:\\s*(\\d+)");
                if (sm.Success) int.TryParse(sm.Groups[1].Value, out schemaVersion);
            }

            if (args.Length >= 1 && args[0] == "--version")
            {
                Console.WriteLine(
                    "{\"app\":\"AcademIQ\",\"version\":" + JsonEscape(version) +
                    ",\"schemaVersion\":" + schemaVersion +
                    ",\"installDir\":" + JsonEscape(exeDir) + "}"
                );
                return 0;
            }

            string nodeExe = Path.Combine(exeDir, "runtime", "node.exe");
            string entryScript = Path.Combine(exeDir, "app", "src", "portable", "packaging", "installed_app_workload.cjs");
            string custodyWorker = Path.Combine(exeDir, "native", "v16_custody_worker.exe");

            if (!File.Exists(nodeExe))
            {
                Console.Error.WriteLine("INSTALLED_NODE_MISSING:" + nodeExe);
                return 2;
            }
            if (!File.Exists(entryScript))
            {
                Console.Error.WriteLine("INSTALLED_ENTRY_MISSING:" + entryScript);
                return 3;
            }
            if (!File.Exists(custodyWorker))
            {
                Console.Error.WriteLine("INSTALLED_CUSTODY_WORKER_MISSING:" + custodyWorker);
                return 4;
            }

            var argList = new StringBuilder();
            argList.Append(ArgEscape(entryScript));
            for (int i = 0; i < args.Length; i++)
            {
                argList.Append(' ');
                argList.Append(ArgEscape(args[i]));
            }

            var psi = new ProcessStartInfo
            {
                FileName = nodeExe,
                Arguments = argList.ToString(),
                WorkingDirectory = exeDir,
                UseShellExecute = false
            };
            psi.EnvironmentVariables["ACADEMIQ_V16_CUSTODY_WORKER"] = custodyWorker;
            psi.EnvironmentVariables["ACADEMIQ_INSTALL_DIR"] = exeDir;
            psi.EnvironmentVariables["ACADEMIQ_APP_VERSION"] = version;
            psi.EnvironmentVariables["NODE_ENV"] = "production";

            using (var proc = Process.Start(psi))
            {
                if (proc == null)
                {
                    Console.Error.WriteLine("FAILED_TO_START_INSTALLED_NODE");
                    return 5;
                }
                proc.WaitForExit();
                return proc.ExitCode;
            }
        }
    }
}
