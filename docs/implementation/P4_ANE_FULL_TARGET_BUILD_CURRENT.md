# P4 ANE full ordinary-user target | consolidated candidate

EV-0424 corrected source candidate, **ADMITTED under ADR-061 / EV-0426, PREPARED, NOT ISSUED**. ADR-059 and ADR-060 consumed by preflight STOP; old commands retired. Entry point `research/probes/p4_ane_full_platform/build_and_launch.ps1` at exact containing commit. EV-0425 records owner-returned PREFLIGHT_PASS at exact EV-0424 candidate `be59de854a1a77c6a8c163016a66ccf5448a9e29`. Exact full build/target approval recorded.

## Single admitted full attempt

- Administrator PowerShell x64, existing Python 3.12.3 x64, Node v24.22.0 win32 x64 with EV-0266 SHA-256 ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c; exact prior EV-0395/0398 presenter 24576 bytes SHA-256 9178acd78ee8faff6044975fbcbc5791b07698a8d6a3acb6451321ddcc40b7e8. No installation or runtime acquisition.
- Stage exact tracked scope at approved candidate in new protected ignored .academiq-local/p4-ane-0419; existing reviewed store lock 697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730, review ZIP 34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0, retained integrated package feature manifest, exact current reviewed cache/unpacked bytes and selected graph before/after build. Native store tree 1312345b2a767ec4216437e9f2244dd25d6e2e45; existing installed 1.99.1-x86_64-pc-windows-msvc, no lock regeneration or new dependencies. Verify signed inbox C# compiler, existing manifest, preserve originals and prior artifacts.
- One private existing Ubuntu-24.04 WSL no-effect regression batch, 68 expected assertions in ten affected suites, per-suite 45-second limit and separate Windows handoff cap 520 seconds. Retain exact suite and archive hashes, no broad replay. WSL verification is separate from Windows ordinary-user product runtime.
- Build only two Rust binaries (ane_journal_worker, v16_custody_worker) with locked offline Cargo one job, plus C# observer/outer job with signed inbox compiler. Proposed build-only owned Windows Job Object committed-memory limit 1000000000 bytes, active process limit 16, reserve at least 500000000, Rust 900 seconds maximum, C# 60 seconds; runtime and graph query limits 15/20/60 seconds. Assignment before resume, zero active descendants at successful settlement, no limit termination. ADR-061 adopts unchanged ADR-059 build-only envelope, not a relaxation of the target ceiling. Compiler/runtime feasibility and native implementation are unverified. Preserve logs and exact evidence; any failure stops.
- After genuine PREPARED receipt and source/binary/receipt pin revalidation, exactly one ordinary-user launch through existing Explorer, no token changes. Existing target 350000000 total ceiling with 150000000 shell/50000000 helper sampled envelopes, 500000000 reserve, 95-second shared journey, 115-second outer supervision and bounded parent observer. Two synthetic popups, four owned callbacks, consent/mutation fence, native ACL/custody/journal and durable restart without replay. Nine total job process instances; zero active, no limit terminations, independent clean exit receipts. No human visibility inference or production claim. Outer build/target receipts must reconcile.

## Execution boundary

Current owner-local toolchain, rights/cache and actual Windows implementation have not been verified here. This is an executable source candidate, not an executed build or a guaranteed pass. No manually fabricated prepared.json or separate trial run. Run the pinned full invocation below once under ADR-061. Read-only preflight passed (EV-0425); no further preflight-only rerun required. Return sanitized terminal result only; retain private logs locally. STOP/UNKNOWN requires reconciliation before any new attempt. No acquisition/install/settings/CI/production data/P5/A7/release; R0. ANE-09 closure only on qualifying evidence, original FX-14/15 and formal P4 obligations separate.


## Recovery boundary

[EV-0422](../evidence/2026-12-14-EV-0422-ane-preflight-path-recovery.md) establishes preflight failure and five absent attempt/claim flags. The two corrected launchers retain reparse rejection, use scalar .NET calls, and report exact substep/type/line. Read-only self-check precedes attempt creation. No old command replay; no local artifacts deleted. Windows initial self-check passed in EV-0425; build and target remain unverified. All previously proposed scope, caps and deadlines unchanged.


## EV-0424 read-only preflight

From existing Administrator PowerShell primary clone, fetch origin/main, identify the exact EV-0424 containing commit, verify entrypoint blob e5157d67634b9f9dfe99748d5ffbe341ad9c9978, load its source with git show, invoke the scriptblock with -CandidateRevision set to that exact commit and -PreflightOnly. This mode returns before attempt directory creation, compilation or target launch. Return sanitized PREFLIGHT_PASS or STOP. No PATH/global changes. Full build/target still requires fresh exact approval, and is not implied by preflight success. [Evidence](../evidence/2026-12-14-EV-0424-ane-python-alias-recovery.md).

## EV-0425 actual preflight disposition

[Owner-returned PREFLIGHT_PASS](../evidence/2026-12-14-EV-0425-ane-windows-preflight-pass.md) confirms initial Windows setup and Python 3.12.3 x64. Attempt absent, target not reached. Full build and target candidate unchanged, exact revision `be59de854a1a77c6a8c163016a66ccf5448a9e29`. Fresh exact approval recorded in EV-0426; no build/cache or product acceptance inferred.

## Owner command (one full invocation only)

```powershell
$ErrorActionPreference = 'Stop'
git -c http.version=HTTP/1.1 fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'FETCH_FAILED' }
$rev = 'be59de854a1a77c6a8c163016a66ccf5448a9e29'
$ref = "${rev}:research/probes/p4_ane_full_platform/build_and_launch.ps1"
$pin = git rev-parse $ref
if ($LASTEXITCODE -ne 0 -or $pin -cne 'e5157d67634b9f9dfe99748d5ffbe341ad9c9978') { throw 'ENTRYPOINT_PIN' }
$source = git show $ref
if ($LASTEXITCODE -ne 0) { throw 'ENTRYPOINT_READ' }
& ([scriptblock]::Create(($source -join "`n"))) -CandidateRevision $rev
```

Return sanitized terminal JSON (COMPLETE or STOP) or last stage if output absent. No rerun; preserve local evidence.
