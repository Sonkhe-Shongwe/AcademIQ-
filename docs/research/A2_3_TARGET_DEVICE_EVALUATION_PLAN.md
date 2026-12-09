# A2.3 | Target-device and notification/AI evaluation plan

Status: read-only hardware inventory supplied; runtime/notification/model experiments not executed. See [generalized profile and shortlist](A2_3_RESOURCE_PROFILE_AND_AI_SHORTLIST_2026-12-09.md). No installation, download, system configuration change, remote inference, paid service or application development authorized here. Initial Windows-first candidate is not adopted. Target-device evidence cannot be substituted by ChatGPT Linux or JavaScript research results.

## 1. Read-only owner-local profile

Run in ordinary Windows PowerShell (no administrator required for typical systems), then review/redact output before sharing privately. Do not include host name, serial numbers, user names, full file paths or credentials. Store only non-identifying hardware classes/aggregate measurements in public receipts if cleared. Hardware inventory command outputs supplied by owner; original outputs retained outside public repository. Owner reports constrained normal-session headroom from previous diagnostics; reuse this for planning instead of repeating the general memory inventory. Runtime inventory and instantaneous pre-test measurements remain pending only for specific future experiments.

```powershell
Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors
Get-CimInstance Win32_ComputerSystem | Select-Object @{Name='RAM_GB';Expression={[math]::Round($_.TotalPhysicalMemory/1GB,1)}}
Get-CimInstance Win32_VideoController | Select-Object Name
Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,OSArchitecture
Get-PSDrive -PSProvider FileSystem | Select-Object Name,@{Name='Free_GB';Expression={[math]::Round($_.Free/1GB,1)}}
```

Optional existing runtime discovery (do not install missing tools): Get-Command python,node,rustc,ollama,dotnet -ErrorAction SilentlyContinue | Select-Object Name,Version. Version availability is not execution proof; check runtime individually if selected. GPU name alone does not prove dedicated VRAM or acceleration. Free disk listing is drive-level capacity only; verify suitable target location privately.

## 2. Native reminder validation

After choosing an authorized minimal isolated prototype/packaged candidate, verify app identity and ability to schedule/cancel by stable ID. Use harmless synthetic reminders, not real personal records. Measure scheduled vs observed dispatch/visible notification separately. Cases: running app, minimized, fully closed, no network, sleep/resume, reboot, permission disabled, quiet hours, cancellation/revision before due, repeated scheduling, date/time-zone behavior, missed-trigger catch-up. No device reboot, settings change or packaging/install without owner-local approval and safe execution. Record exact environment, source revision, time window, observed latency, pass/fail/unexecuted, screenshots redacted if appropriate, restore settings after any approved test. Do not claim powered-off delivery. No real results yet.

## 3. Document and model evaluation

Use permitted synthetic gold-labelled varied layout and revision cases (include large synthetic PDF, tables, OCR if authorized, narrative dates, source anchors and adversarial text). Measure exact field precision/recall, unresolved cases, false confirmed facts, reviewer time, wall time, peak memory, model storage, power/resource impact where observable. Compare deterministic baseline, local model and hybrid only once target profile, actual installed runtime, candidate model licences, resource budget and authorization verified. Do not fetch models or upload private material merely to test. Do not infer consumer subscription API entitlement. If no usable model exists locally, mark blocked/unexecuted and preserve manual baseline. Runtime/cost thresholds need owner review before product acceptance.

## 4. Additional verification

Compare candidate shell startup, idle resource use, native accessibility, offline operation, local data custody and clean installer/uninstaller in authorized isolated test workspace. Check solver on larger multi-module cases with split sessions, locks, dependencies, priorities and infeasibility. Test SQLite and private document bundle restore with interruption, migration and stable associations. These are planned tests, not requirements for a specific stack. Keep A2.4 architecture recommendation provisional where target evidence is missing; report exact residual blockers. Engineering-OS readiness and owner-approved compatibility migration remain separate application-development prerequisites.
