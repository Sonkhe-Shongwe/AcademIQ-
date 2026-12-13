# EV-0377 | Original evidence recovered; corrected recovery gate tested

Expected parent `ae6bbd091cc806b47fff4363e114cc598cd03a34`. Owner read-only EV-0376 diagnostic supplied identical original WSL and Windows result, six PASS suites (13+13+10+3+4+1=44), all twelve recomputed log hashes match. All six stdout digests exactly equal historical EV-0373 receipt, each 64 characters. Actual final suite stdout SHA-256: `89c8243bf843f2762305c01fbbdd71a0c1f51627e1cd5e26cebaaedcb118336c`. Original EV-0373 record is correct; EV-0374 runner had a 62-character transcription. Prior failed recovery preserved. Owner-reported hash computation, not independent access to owner files.

Reconciled exact receipt (original target STOP before display):

```json
{
  "exitCode": 1,
  "result": {
    "status": "STOP",
    "revision": "bf00d6a31f17ef4997b065fb6111f2373d6182e4",
    "suites": [
      {
        "suite": "ane_wire_presenter.test.cjs",
        "status": "PASS",
        "exitCode": 0,
        "counts": {
          "tests": 13,
          "pass": 13,
          "fail": 0,
          "cancelled": 0,
          "skipped": 0,
          "todo": 0
        },
        "stdoutSha256": "c1c4014843b8fb8907e59ef32e61a2b42b6a2fb08811d814608492c663994049",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "ane_presentation_host.test.cjs",
        "status": "PASS",
        "exitCode": 0,
        "counts": {
          "tests": 13,
          "pass": 13,
          "fail": 0,
          "cancelled": 0,
          "skipped": 0,
          "todo": 0
        },
        "stdoutSha256": "c0be90a17c09c1178bc03993cb98a55a7351adfa6405051b6d59b0dfd5612748",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "ane_owned_process_wire.test.cjs",
        "status": "PASS",
        "exitCode": 0,
        "counts": {
          "tests": 10,
          "pass": 10,
          "fail": 0,
          "cancelled": 0,
          "skipped": 0,
          "todo": 0
        },
        "stdoutSha256": "8b5349bd03376d178b5317a510e874e9052f0559e08190e40c72897126200fb2",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "ane_presentation_workspace_http.test.cjs",
        "status": "PASS",
        "exitCode": 0,
        "counts": {
          "tests": 3,
          "pass": 3,
          "fail": 0,
          "cancelled": 0,
          "skipped": 0,
          "todo": 0
        },
        "stdoutSha256": "2e90c21895ac327d23270088ef5233994a7321e9e62e01860629b4d56d46d3e4",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "ane_workspace_http.test.cjs",
        "status": "PASS",
        "exitCode": 0,
        "counts": {
          "tests": 4,
          "pass": 4,
          "fail": 0,
          "cancelled": 0,
          "skipped": 0,
          "todo": 0
        },
        "stdoutSha256": "76baac2d285f73259540338e4e1a77c52afd38f8be35d2a5d75b98906c39c683",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "ane_desktop_profile_http.test.cjs",
        "status": "PASS",
        "exitCode": 0,
        "counts": {
          "tests": 1,
          "pass": 1,
          "fail": 0,
          "cancelled": 0,
          "skipped": 0,
          "todo": 0
        },
        "stdoutSha256": "89c8243bf843f2762305c01fbbdd71a0c1f51627e1cd5e26cebaaedcb118336c",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "target": {
      "status": "STOP",
      "stage": "PREPARE",
      "reason": "COMPILE_FAILED",
      "exitCode": 1,
      "nativeFixturePassed": false
    },
    "nativeFixturePassed": false
  },
  "ownerObservedPopupCount": null
}
```

Implemented [corrected runner](../../research/probes/p4_ane_recovery_v2/run.py), [compile recovery](../../research/probes/p4_ane_recovery_v2/prepare.ps1), [target](../../research/probes/p4_ane_recovery_v2/target.cjs), [fixture test harness](../../research/probes/p4_ane_recovery_v2/selftest.py). New guard validates exact historical revision, failed stage, suite names/counts/status and full digest format before existing strict admission. No relaxed equality or skipped hash verification. Core/workspace/WinForms/supervisor pins unchanged; target and compile logic unchanged from EV-0374 except new custody path. Local Python fixture test: 12/12 passed, including correct recovered manifest, valid synthetic evidence, malformed hash, altered result/suite/log/archive/binding/owner receipt/source and unexpected target/executable markers. The exact tested check_manifest and check_prior function bodies matched staged source Git blob `4d33cdbf8cfe8db3291635e71025919ffc94caa7`. Local fixture harness used an extracted module and independently supplied recovered manifest; published harness imports runner directly, not itself executed here. No real prior local evidence revalidation or Windows compile/display performed by this fixture. No new application tests; prior 44/44 not counted twice.

One fresh bounded corrected recovery under all ADR-051 and ADR-052 safeguards. Prior attempts consumed; no replay. Corrected manifest uses exact recovered final SHA-256 and validates all six suite identities, counts, hash formats and original failure stage. Revalidate original local receipt, six suite receipts and log hashes, Windows receipt, archive/runtime/source pins, absent target/compiled markers before reuse. No repeated application tests if admission passes. Compile once with explicit existing System.Core.dll reference; at most two generic app-owned popups from distinct isolated v16 reminders in one interactive session, resource ceiling 350000000 bytes and reserve 500000000 bytes, durable restart no replay, exact child/bridge exit and honest owner observation. Fresh attempt custody only, five-minute bounded target, stop on mismatch or uncertainty, no automatic retry. No SDK, new dependencies, install, system settings, UAC/account/startup/task/service changes, production, CI, release, P5 or A7. R0. Original FX-14/15 and fully terminated-process and ordinary-user obligations preserved. Requires explicit owner adoption before fresh compile or display.

[Held handoff](../implementation/P4_ANE_RECOVERY_V2_HANDOFF.md). ANE 6/9 (66.7%), P4 2/5 (40%), formal 1/3; overall 13/33, packages 4/11. Local unpublished work unknown. Connector-equivalent structural/digest/reference checks, not native validator.
