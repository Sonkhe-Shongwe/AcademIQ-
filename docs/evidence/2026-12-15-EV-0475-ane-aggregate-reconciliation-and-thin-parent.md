# EV-0475 | EV-0472 aggregate STOP reconciled and thin-parent recovery prepared

EV-0475 reconciles the primary clone (`e356bf482dd112c293c403e9419f62a960cb9c87` fast-forwarded to `babf7734362f1d68f27a52793bedebe16de3717b`, clean working tree, 0 scoped processes, non-Administrator PowerShell shell `IsAdmin=False`) and independently verifies `.academiq-local/p4-ane-0470/.academiq-local/p4-ane-0434/` read-only. All 10 prepared receipts, 5 binaries and 125 target source blobs at candidate `c0a858e78390e21a9661e95404de30546ceb8d79` match intact. Allowlisted `projectAttribution` and receipt verification establish the exact first violated predicate of EV-0472: `firstViolation.mask = 1` (`AGGREGATE` only) at sample 81, where `jobPeakBytes = 190074880` + `externalPeakBytes = 159961088` = `350035968` bytes, exceeding the `350000000` ceiling by `35968` bytes. All other bounds passed (`reserveBytes = 2143752192`, `minimumReserveBytes = 2044538880 >= 500000000`, `total = 7 <= 9`, `active = 6 <= 8`, `limitTerminations = 0`, 6 observed classes with `SYSTEM_CONHOST_CANDIDATE = 0`, 1 unreconciled short-lived bootstrap identity). `target.receipt.json`, `supervisor.receipt.json` and `public.receipt.json` are absent; no popup, restart or delivery acceptance is inferred.

## Verified local receipt pins (`p4-ane-0470`)

| Artifact | SHA-256 |
| --- | --- |
| `prepared.json` | `dae9512da83672102494a122d1d84dc63993c01f4ea493a0ca3b4976adfb5527` |
| `recovery.receipt.json` | `c75b15afff2c1d0be1c0d41119dc882fcd7d10cc18ac05d49bf8b796f6f9c018` |
| `windows-attempt/outer.receipt.json` | `6fe4cfa004eb50ce28bbc821bbf874e5ac847b435fcd60d199c9896229d03323` |
| `windows-attempt/outer.attribution.json` | `d238b7716c61f16da8c875dd63f6bd2d7a4bf3ca5826643f4002b5351e0818ee` |
| `windows-attempt/target.entry.json` | `7f6c121c4c7702698f7bd2231c292fea57a018bb7be062fedd45a525d8a5a6c4` |
| `windows-attempt/target.claim.json` | `8b9aff0e18dba0cce4b1f1133054e225b4071c892ec065cc5080d8c8166715e0` |
| `windows-attempt/ready.json` | `fadf97d9d35544f894944ba99898b1983ee9a6ee55a97f04d365a32d39e3e575` |
| `windows-attempt/outer.ready.json` | `0cb0835f0fa8fc03ee317f6f7f12cc51810c65348a0e54f0d499b5b561d4f664` |
| `windows-attempt/stop.request` | `04dedf8afeb8a4177a009f41bb78018af601e341ed4322d4073911c9ac879726` |

## Causal root cause and smallest source-only correction

`OuterJob.cs::External` adds the `PrivateUsage` of the elevated parent process and `AcademIQ.Observer.exe`. In EV-0469/EV-0472, `launch.ps1` kept a Windows PowerShell 5.1 process (`50667520` bytes fresh -> `80637952` bytes after preflight hashes -> `68403200` bytes after GC and `Shell.Application`, growing up to `~140 MB` under low-pressure heap retention) alive as the elevated `parent`, driving `externalPeakBytes` to `92864512` (EV-0469) and `159961088` (EV-0472). Because near-complete execution in EV-0469 reached `jobPeakBytes = 226455552`, keeping PowerShell 5.1 as `parent` leaves insufficient headroom below the `350000000`-byte ceiling.

Read-only measurement of stdlib-only Python 3.12.3 x64 (`Win32Runtime` / streaming digests) shows `8687616` bytes `PrivateUsage` after imports and `8826880` bytes after streaming the 94 MB `node.exe` binary. EV-0475 decouples heavy PowerShell staging (`research/probes/p4_ane_0475/run.ps1`, git blob `7f7624f5a5627decb1d67b61be39b0d2ee0fecac`) from a thin elevated Python 3.12.3 x64 parent supervisor (`research/probes/p4_ane_0475/parent_wait.py`, git blob `3ad5c6670d1938979d2d6be11b71dff441d688d5`), using a one-shot exiting `powershell.exe` helper solely for `ShellExecute` and preserving all 5 verified binaries, all 125 unchanged EV-0467 target sources, all 75 `src/native` files, and every resource, identity, custody, deadline (`95s`/`115s`), headroom (`1500000000` start / `500000000` reserve / `350000000` aggregate / `150000000` parent / `50000000` helper / `8` active / `9` total) and acceptance predicate unchanged.

## Verification evidence (no Windows target execution)

- `python -B -m unittest -v research/probes/p4_ane_0475/test_parent_wait.py` (blob `121f51a952991dea0a1bc227e6665be09c0f754c`): 9/9 passed (streaming SHA-256/Git blob & `O_EXCL` save, PE32+ GUI validation, PowerShell 5.1 AST verification of `ShellExecute` snippet and `run.ps1` with exact `parent_wait.py` blob pin, disclosure hygiene scan, real Win32 read-only self-inspection `< 30 MB`, and mocked `COMPLETE`, `ATTEMPT_EXISTS_NO_REPLAY`, `START_HEADROOM`, `OUTER_STOP`, `PARENT_RESOURCE`, and `HELPER_IDENTITY` lifecycle gates).
- `node --test research/probes/p4_ane_full_platform/attribution_report.test.cjs research/probes/p4_ane_full_platform/outer_receipt.test.cjs`: 10/10 Node test items passed (11 attribution projection checks and 9 outer receipt tests).
- Static invariance: 125/125 target source blobs and 75/75 `src/native` entries match `c0a858e78390e21a9661e95404de30546ceb8d79`; `.academiq-local/p4-ane-0470` receipt hashes unchanged.

## Requested owner admission and unchanged scores

Target routes remain parked (`ADR-073` consumed, no replay). Requested next owner admission: authorize one EV-0475 protected no-build staging and full ordinary-user Windows acceptance run in fresh `.academiq-local/p4-ane-0475/` via `research/probes/p4_ane_0475/run.ps1` and `research/probes/p4_ane_0475/parent_wait.py`, reusing all 5 verified binaries and 125 unchanged EV-0467 sources (`c0a858e78390e21a9661e95404de30546ceb8d79`) with `1500000000` starting headroom and all original limits/acceptance gates preserved; no recompilation, regression replay, automatic retry or settings changes.

No new product acceptance credit: ANE 8/9 (88.9%), formal P4 2/5 (40%) and 1/3 checks, overall 13/33 (39.4%) and 4/11 closed packages.
