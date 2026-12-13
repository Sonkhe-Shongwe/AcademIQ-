# EV-0379 | Corrected compile and prior evidence reuse succeeded; startup STOP

Expected parent `6cb0b9df3e2b15f2f2b40aaefde9f709cc180fbb`. Owner-reported exact EV-0377 execution under ADR-053. 44 retained checks admitted by original receipt, log hashes and unchanged input verification; zero repeated application tests. Compilation succeeded by control flow: vertical requires successful prepare and validated PREPARED receipt before target invocation; target validates executable hash/session metadata before CHILD_START. Windows child exit observed with code 0, bridge exit observed without bridge force. Supervisor full receipt still needed for show/closed counts, Windows forced flag and resource evidence. No delivery stage reached by reported control flow; owner observation null. No claim of popup or ordinary-user proof.

```json
{
  "exitCode": 1,
  "result": {
    "status": "STOP",
    "revision": "f021482426b0374abe2c184ea30fceb732eb0a8a",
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
    "testsExecutedThisRun": 0,
    "target": {
      "status": "STOP",
      "stage": "CHILD_START",
      "reason": "TARGET_ASSERTION_OR_EXCEPTION",
      "exitCode": 1,
      "nativeFixturePassed": false,
      "bridgeExitObserved": true,
      "bridgeForced": false,
      "childExitObserved": true,
      "childExitCode": 0,
      "stdoutSha256": "be997285d0402b06e3291681ba5c4dfeea2410cd7aba8f8f6661a85f57ae09a2",
      "stderrSha256": "bd7b75921af6a3e3c0e158560545c186cc2a63782c24e20c76d41138875a6b9e"
    },
    "nativeFixturePassed": false
  },
  "ownerObservedPopupCount": null
}
```

Source inspection: generic TARGET_ASSERTION_OR_EXCEPTION during CHILD_START most likely arises from final readiness assertion after 10-second poll; readiness reads ready.json, validates hash/session/pid, heartbeat age -1000..2500 ms, combined bytes <=350000000, reserve >=500000000 and wire.ready(). Read failures swallowed, exact cause unknown. Inspect existing .academiq-local/p4-ane-0377/windows-attempt/{prepared.json,compile.monitor.json,ready.json,supervisor.receipt.json} and private WSL qa/ane-0377/{target.stderr,target.stdout,prepare.stdout,prepare.stderr} read-only; compare heartbeat identity and supervisor counts, diagnostic codes and resource values; do not infer historical heartbeat freshness from current clock. Preserve original logs, no replay. ADR-053 consumed. No fresh compile or actual effects without applicable authority. Owner-local raw files not independently accessible; local unpublished work unknown. ANE 6/9 (66.7%), P4 2/5 (40%), formal 1/3, overall 13/33, packages 4/11. Original FX-14/15 and fully terminated-process obligations remain open. R0. Connector-equivalent structural/digest/reference checks, native validator not run.
