# EV-0327 | Resource-aware application-host verification complete (recovered)

Expected parent 548a6ffc8e238af7fd9c1b0aebad385208bd6b48, tree 3def372f384565a350a95b0bbcb51275ae7cfde5. Owner reported accidental terminal closure and returned read-only recovery diagnostic: attemptExists=true, bindingPresent=true, matchingProcesses=0, windowsStageStarted=true; seven completed suite receipts, targetResult and targetBatchResult agree with finalResult. Recovery command checked binding revision if present. The recovered public-safe final receipt is reproduced below (owner supplied, raw files and reported hashes not independently accessed or recomputed by agent):

```json
{
  "status": "COMPLETE",
  "revision": "548a6ffc8e238af7fd9c1b0aebad385208bd6b48",
  "suites": [
    {
      "suite": "custom_windows_host.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 23,
        "pass": 23,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "2a3d5be3b233813413b8846842cd21de51620a813f8ccc58060669046befb159",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "custom_windows_receipt.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 29,
        "pass": 29,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "d242d97aed0113e1e40bf3e98bb3e83156892c210260f11f4663c07c217b561c",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "custom_delivery_host.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 15,
        "pass": 15,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "6993a0dc5a3b9f64bac6d05056be28d18f04132dd40920f0855db455930dcd1c",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "custom_delivery_ui.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 7,
        "pass": 7,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "3cabdcd8fec2fb4cfc76ebf1d66ef39c7ff50f7e79797f9e0a14ebdd06dd72d6",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "custom_delivery_http.test.cjs",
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
      "stdoutSha256": "95ea270a78df28c3012f749be71b1ed59e03b2429d7e59ce42f59bf199b02511",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "integrated_workspace_http.test.cjs",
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
      "stdoutSha256": "a0071b3fc09a5f47a16317201b43e9e355cd25b31bda9142800f1d9520ffeeca",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "custom_windows_http.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 5,
        "pass": 5,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "365708cbdf1256c1a8948adadd6a3edf56625d4b2f5d437632a9fa9917d5dd81",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    }
  ],
  "target": {
    "status": "APPLICATION_HOST_COMPLETE",
    "resourceAdmissionChecked": true,
    "signedForms": true,
    "cancelledBeforeDue": true,
    "earlySuppressed": true,
    "automaticPoll": true,
    "readWhilePending": true,
    "mutationFenced": true,
    "closedDurably": true,
    "restartNoReplay": true,
    "finalCancellation": true,
    "nativeUnchanged": true,
    "layout": true,
    "dismissed": true,
    "readinessChecks": 1,
    "popupCount": 1,
    "childExit": 0,
    "samples": 14,
    "sampledPeakCombinedBytes": 244465664,
    "sampledMinimumWindowsReserveBytes": 1002119168,
    "nativeFixturePassed": false,
    "exitCode": 0,
    "stdoutSha256": "16f9018b4317345cbcc2ce9810f2c4460c2e5ec09d1a1d1b0907079fd100c52a",
    "stderrSha256": "6646688d4cc47859b0cee55869b7799febdd3184bedd3665756204a344a1ec51"
  },
  "nativeFixturePassed": false
}
```

Exact revision, 84/84 no-effect checks, zero fail/cancel/skip/todo, all seven suite exits zero. The saved final receipt and target batch exit 0 establish programmatic completion notwithstanding interrupted console observation. No separately captured outer shell exit or human observation for this run. No matching WSL command lines were found by the bounded recovery diagnostic; not independent proof of all Windows processes absent. The runner's exact source/runtime pins and acceptance predicate support the reported result. Do not rerun to recover console or visual observation.

Actual synthetic application-host automatic polling used one readiness check and one recorded popup, with all 13 programmatic flags true, exact owned closure and restart/no replay, final cancellation and unchanged native state. Low-memory deferral and cancellation while readiness is pending covered by no-effect tests; actual successful target was resource-ready on first check, not a demonstration of actual low-memory deferral. 14 samples: peak combined estimate 244465664 bytes below 350000000, minimum Windows reserve 1002119168 above 500000000. Existing partial resource sampling method, not continuous whole-system or WSL peak. No human readability or perception claim; layout/dismissal are programmatic only. Actual elevated context, disposable synthetic data, not installed or ordinary-user delivery. Prior EV-0320 human observation remains at its own revision; not transferred to this run. Historical EV-0324/0325 UNKNOWN unchanged. Overlapping earlier tests not additive. ADR-044 exact one-shot execution fulfilled and consumed. No source change, settlement of historical attempt, new effects or production credit. Local unpublished work unknown.

P4 2/5 milestones implemented/verified, 1/3 formal; overall 13/33, packages 4/11, R0. FX-14/15, M03-M05 and applicable target gates open. Native fixture false. The proven custom user-launched session is not native scheduling, installed/closed-process delivery, offline/sleep/resume/quiet-hours/denial support or production readiness.

Next proposed objective, not adopted: stop one-shot feasibility experiments and consolidate a reusable custom session reminder delivery service in the actual host, with multiple distinct synthetic occurrences, serialized owned-adapter lifecycle, per-occurrence durable issuance/receipt identity and bounded session budget, resource deferral, cancellation, restart and explicit unresolved-outcome fencing. Preserve the one-shot historical candidates and do not permit additional actual Windows effects under consumed grants. Source and no-effect tests only under fresh applicable approval; no default profile/production binding, installation/startup, configuration changes, native replay, dependency expansion, phase advancement or original acceptance reduction. Review remaining native and installed-app acceptance separately against the adopted requirements before phase closure. Any actual target execution requires its own bounded authority. If owner happened to see the completed popup, optional observation may be recorded without replay, otherwise remain unknown.
