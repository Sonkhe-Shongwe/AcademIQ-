# P0 | Consolidated target verification and authority handoff

Current evidence EV-0045. Portable foundation has 206/206 assertions across eight suites, including synthetic startup, custody, backup and isolated sealed-generation selection. None of the three adopted P0 full checks has been executed at full scope. No Windows installation or native commitment authorized by this document. Do not repeat generic hardware inventory, install tools, modify the primary clone, or use private academic data.

| Adopted check | Existing evidence | Remaining decisive work |
| --- | --- | --- |
| P0-C01 | Strict command boundary, representative real request-to-SQLite, trusted Linux startup | Actual isolated Windows shell, narrow renderer bridge, offline launch and keyboard focus; install/upgrade/remove verification as applicable |
| P0-C02 | Portable migrations, receipt/rollback, file promotion/backup, sealed restore selection | Chosen target adapter and filesystem tests, live activation with explicit confirmation and preserved original, store epochs, actual concurrent writer/worker quiescence; no native reminder reconciliation claim |
| P0-C03 | POSIX private paths, bounded synthetic file/backup sizes, leaf-process timeout/output tests, five Linux core RSS/elapsed samples | Native private ACLs, bounded actual process tree and cancellation/reap, admission/peak/private memory and launch/idle measurement on reference Windows profile |

TG01: inventory existing target toolchain, choose isolated candidate and run target UI/resource experiments only with applicable permission and rights. TG05: target storage, isolation, migration and restore fixtures; full semantic and later reminder obligations remain. TG07: native schema and expected-parent connector checks retained; applicable local validator/hooks/custody not inferred. TG08: pin chosen runtime and exact direct/transitive artifacts, licenses/notices, distribution and branding obligations, R0. No gate closure claimed.

## Single owner-local preflight (read-only)

In PowerShell in the owner-designated primary AcademIQ clone only, run the following read-only inventory. It reports status counts, HEAD, available command names and installed WebView2 registry versions, not local paths, credentials, or academic records. No fetch/pull/reset/install is performed. If the primary clone is unknown or dirty, stop before any follow-up changes; preserve unpublished work. A stale HEAD is a finding, not permission to synchronize.

```powershell
git rev-parse HEAD
git branch --show-current
$changes = @(git status --porcelain --untracked-files=normal)
"ChangedOrUntrackedCount=$($changes.Count)"
foreach ($name in @('node','npm','rustc','cargo','dotnet','python','git')) {
  $available = [bool](Get-Command $name -CommandType Application -ErrorAction SilentlyContinue)
  "$name available=$available"
}
$locations = @(
 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\*',
 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\*',
 'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\*'
)
$versions = @(Get-ItemProperty -Path $locations -ErrorAction SilentlyContinue |
  Where-Object { $_.name -like '*WebView2*' } |
  ForEach-Object { $_.pv } | Sort-Object -Unique)
"WebView2Versions=$($versions -join ',')"
```

Send only the output above. No tool installation even if unavailable. Exact runtime versions and artifact/license pins will be checked for the chosen candidate, not inferred from command presence. No broad CPU/RAM re-survey. The published remote HEAD is independently verified at each continuation; compare owner-local HEAD without assuming clean state. The script has not been executed on Windows by ChatGPT.

## Decision after preflight

1. If an existing suitable runtime is present, prepare one isolated, synthetic native candidate plan and obtain applicable authority for actual target execution. Separate any necessary installation, dependency fetch or irreversible platform commitment for explicit approval after R0 and rights preflight.
2. If native work cannot proceed, owner may explicitly authorize deferral of native P0 closure and independent P1 portable implementation, retaining all original checks and P0 dependency on downstream integration. This is a proposed decision, not an existing grant or permission to award P0 acceptance.
3. Follow existing resource measurement plan: actual target cold/warm, private bytes/working set, available memory, responsiveness, exit and worker tree; provisional budgets are not accepted limits. Batch target tests to minimize owner work. Keep owner data untouched and no release/A7.

Stop routine portable expansion unless a concrete blocking defect or admitted objective remains. Source-tested is not accepted. See [scorecard](../PROJECT_STATUS_CURRENT.md), [gate plan](A5_TECHNICAL_GATE_PLAN.json) and [resource plan](A5_FEASIBILITY_AND_RESOURCE_PLAN.md).

## Owner preflight received (EV-0046)

Owner selected P0 closure first. Main, zero changed/untracked items, seven commands available and WebView2 registry version 158.0.4370.61 reported. Local HEAD not visible; exact runtime/toolchain/SDK and MSVC availability pending. Collect only these missing items, not the full inventory again. No sync, install or native commitment implied. [Sanitized evidence](../evidence/2026-12-10-EV-0046-owner-windows-preflight.md).

## Exact toolchain reported (EV-0047)

Owner reported exact versions, MSVC toolchain and local HEAD; remote comparison confirms ancestor, 22 commits behind at EV-0046. No sync performed. [Evidence](../evidence/2026-12-10-EV-0047-windows-toolchain-candidate.md). [Pinned native probe proposal](P0_NATIVE_PROBE_PLAN.md) selects initial evaluation candidate only. Next guarded owner-local fast-forward and validator plus bounded probe authority; no further generic diagnostic.

## ADR-025 authorized probe (EV-0048)

Owner granted isolated native Tauri feasibility and verified R0 project-scoped downloads. Source staged under [research/probes/p0_native](../../research/probes/p0_native/README.md); actual Windows sync/prepare/build still unobserved. Next owner-local guarded fast-forward, existing validator, archive exact probe source into fresh isolated temp directory and run prepare.ps1 from the owner's usual Administrator PowerShell. Return lock and audit/license evidence before compile. All original acceptance checks retained.

EV-0052: [permanent local workspace](LOCAL_WORKSPACE_CURRENT.md) supersedes continuing TEMP instructions. Owner reported review export passed; migration to `.academiq-local/p0-native` and review upload next. Existing lock/cache and evidence preserved. No formal credit.
