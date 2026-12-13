# EV-0373 | Target compile STOP, 44/44 affected tests retained

Owner-reported exact EV-0372 revision `bf00d6a31f17ef4997b065fb6111f2373d6182e4`: 44/44 across six suites, zero fail/skip/cancel/todo; target STOP PREPARE COMPILE_FAILED, wrapper exit 1. No actual target display invoked by control flow; owner observation null. Compiler exit code and monitor stop reason not included in terminal receipt. Compiler logs written before generic COMPILE_FAILED; inspect existing compile.stdout and compile.stderr read-only. Missing System.Core.dll reference for HashSet<T> under /noconfig is a source-review hypothesis, not confirmed diagnosis. Resource/monitor stop also possible. Do not replay ADR-051 batch. Preserve original logs and outputs, no fresh compile or effects without applicable authority. No need to repeat passed checks absent affected change. Raw logs/hashes not independently verified.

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

ANE 6/9 (66.7%) unchanged, P4 2/5, 1/3 formal; overall 13/33, packages 4/11. Read-only compiler log diagnosis next, then smallest corrected target recovery proposal subject to applicable authority. Original FX-14/15, fully terminated-process, tray and ordinary-user obligations remain open. R0. Local unpublished work unknown. No product source change. Connector-equivalent structural/digest/reference validation, not native validator.
