# EV-0382 | Reusable actual desktop notifications verified

Expected parent `ff5b53626a0e09cfec9e650b7b291cd5a733e0e0`. Exact EV-0380 source `50551e3a48553dd971601db498e6d22f1957fc3e`, ADR-054 fulfilled and consumed, no replay. Owner-launched automated receipt and explicit personal observation of two distinct popups. Original 44/44 checks revalidated, no application tests repeated; exact 18432-byte existing binary reused, no compilation. New readiness suite 18/18 in pinned owner-local Node, not additive with earlier same fixture checks. TARGET_COMPLETE, two distinct due occurrences, mutation fenced, restart no replay, Windows child and bridge exit code 0, no force. 125 samples, peak combined envelope 249954816 bytes against 350000000 ceiling; minimum Windows reserve 528461824 bytes against 500000000 minimum (28,461,824 bytes margin). Resource figures are measured/sampled under existing conservative Linux envelope, not general platform capacity. No claim about continuous peak or production workload. All 17 source pins matched live tree; receipt shape/count/hash formats compared with prior evidence. Raw owner-local files not independently accessible here; this is owner-reported actual target evidence, not a separate agent-executed target run.

```json
{
  "exitCode": 0,
  "result": {
    "status": "COMPLETE",
    "revision": "50551e3a48553dd971601db498e6d22f1957fc3e",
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
    "reusedGate": {
      "revision": "bf00d6a31f17ef4997b065fb6111f2373d6182e4",
      "verifiedChecks": 44,
      "logHashesMatched": true,
      "unchangedProductInputs": true,
      "priorDisplayNotInvoked": true
    },
    "binaryReuseGate": {
      "exeHash": "caa4c96107fece18caf1cc65d9b13c38cade0b4203986ba10dc1d3460964897e",
      "bytes": 18432,
      "sourceAttempt": "EV-0377",
      "priorShows": 0,
      "priorClosed": 0,
      "compilerExecuted": false
    },
    "readinessSuite": {
      "suite": "readiness.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 18,
        "pass": 18,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "ae007081c6e708eba143c173dd654d6318b3708a0b2cca221981b6c407b6ecdf",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "applicationTestsExecuted": 0,
    "testsExecutedThisRun": 18,
    "target": {
      "status": "TARGET_COMPLETE",
      "popupCount": 2,
      "distinctOccurrences": true,
      "mutationFenced": true,
      "restartNoReplay": true,
      "childExitObserved": true,
      "childExitCode": 0,
      "bridgeExitObserved": true,
      "bridgeExitCode": 0,
      "forced": false,
      "resourceSamples": 125,
      "peakCombinedBytes": 249954816,
      "minimumReserveBytes": 528461824,
      "administrator": true,
      "nativeFixturePassed": false,
      "exitCode": 0,
      "stdoutSha256": "925077bd63db001fee059207dd7384016c44f319004ef3af1266df6b20916a7b",
      "stderrSha256": "8be77a27245880813efda0d54e4e2c866904ce89a59a7e33cf0178465af10838"
    },
    "nativeFixturePassed": false
  },
  "ownerObservedPopupCount": 2
}
```

ANE-07 earned at bounded actual elevated synthetic-data scope: 6/9 (66.7%) -> 7/9 (77.8%), +11.1 percentage points. ANE-08 consenting background/tray lifecycle and ANE-09 ordinary-user compatibility remain unverified. Formal P4 milestones 2/5 (40%), formal checks 1/3, overall 13/33 (39.4%), packages 4/11 (36.4%). Original FX-14/15 and fully terminated-process delivery remain open, nativeFixturePassed=false expected for ANE route. No new production binding, installation, release, SDK, configuration or scope authority. Earlier failures and unknown outcomes preserved.

Next: implement explicit consenting background/tray lifecycle using existing ANE host and replaceable tray interface, verify no-effect lifecycle, consent withdrawal, quiet/mute, hide/reopen, explicit exit and no replay. Reuse existing validated presentation/custody primitives; new actual tray/Windows effects require applicable separate bounded authority. No new actual target execution under consumed ADR-054. R0. Local unpublished work unknown. Connector-equivalent structural/digest/identity/phase/reference/link checks, not native validator. No product source change in this receipt checkpoint.
