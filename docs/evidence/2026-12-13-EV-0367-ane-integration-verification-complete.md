# EV-0367 | ANE integration verification complete

Owner-supplied terminal receipt, exact EV-0366 revision `5b718b61117e9fdf035d6a07679f2dc22bc87725`, outer exit 0. Receipt matches all six expected suites and counts. Raw logs and artifacts remain private; reported hashes not independently recomputed. Existing runner's exact source/runtime checks precede suites; COMPLETE supports passage of those preflights.

```json
{
  "exitCode": 0,
  "result": {
    "status": "COMPLETE",
    "revision": "5b718b61117e9fdf035d6a07679f2dc22bc87725",
    "suites": [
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
        "stdoutSha256": "a9cd5b91416951f1f3bcef0f38ff42f231c6fd1df61296d03ba6aecec8d16da6",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "custom_delivery_ui.test.cjs",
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
        "stdoutSha256": "51723799375cb0107ddb50fb4f83e9067e09864d275b9a2b247b0fe70a3af5f5",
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
        "stdoutSha256": "bfdc92f18115efaa5f14cb7a7c0f6c362ee0da811050324ce334d2ff78346b76",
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
        "stdoutSha256": "5ab3d482f4932f71d305e44318126ff9ba7258ae80bafab744f85c417c3b017b",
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
        "stdoutSha256": "aaa9d7cd7ef295bb21246a2da06adbc30dc163dadd3247ce279e4fca819ef914",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "suite": "custom_reusable_http.test.cjs",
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
        "stdoutSha256": "3822879692b04c6b5c21697a97d14b4f5c242c2f30239db64ca28f4af99c5db8",
        "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "nativeFixturePassed": false
  }
}
```

27/27, four new actual synthetic v16 HTTP journeys and 23 affected regression checks; zero fail/cancel/skip/todo. The earlier 20/20 Node policy checks at exact source are retained (different suite). Earlier overlapping regression counts are not additive. Verified at bounded synthetic scope: two reminders, seven policy deferrals, hidden-session consent, cancellation while muted, automatic polling, persisted attempt budget and no replay after restart, uncertainty fencing and review, native worker exclusion. No actual desktop popup, standard-user proof, real tray lifecycle, persistent production preference or native fixture pass. EV-0366 consumed; no replay. P4 2/5 and 1/3, overall 13/33, packages 4/11. No source changes or new acceptance credit. R0; local unpublished work unknown.

Next: consolidate reusable desktop presentation/custody and background-session lifecycle under ADR-024/050 within no-effect source scope; retain tested controller and journal, exact prior profiles, least privilege, consent, resource and unknown-effect safeguards. Actual reusable desktop execution, ordinary-user verification and production binding require applicable authority. Original FX-14/15 and fully terminated-process requirement remain open; any revised acceptance disposition must be explicit. No native replay, settings changes, install, dependencies, CI, P5, A7 or release. Connector-equivalent state validation, no native validator.
