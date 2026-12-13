# EV-0329 | Reusable custom session verification complete

Expected parent f843bfc34d0a9184fe4f6db3031772ec60d53220, tree e9a79d208b3de911944d47e7db8e3400050491ae. Owner supplied public-safe exact EV-0328 terminal receipt and outer exit 0. Raw files remain in owner custody; hashes reproduced as reported, not independently recomputed.

```json
{
  "status": "COMPLETE",
  "revision": "f843bfc34d0a9184fe4f6db3031772ec60d53220",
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
      "stdoutSha256": "7f467e4fda72fb604c3777c8021793dac3d8c5f78868220e13028a44be974d36",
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
      "stdoutSha256": "d65194f36b346e9d884c7257a748fdaf3bd1418ee294b22e071fcc4dd92a983e",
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
      "stdoutSha256": "448d7d2e01621c48116409841e389737ab77221c3c9a39883d74a5d92c50aa52",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "suite": "custom_reusable_host.test.cjs",
      "status": "PASS",
      "exitCode": 0,
      "counts": {
        "tests": 12,
        "pass": 12,
        "fail": 0,
        "cancelled": 0,
        "skipped": 0,
        "todo": 0
      },
      "stdoutSha256": "88d3ed965c6bd0f1e2a3cbaf24068516577dcb5f694bb6e7ea467100377cf274",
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
      "stdoutSha256": "2aa3ab2761a17dadd8dfec5c6bb267da6e40bd2d89073ad3a62cabf61109c220",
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
      "stdoutSha256": "c4f61843899642660a5232573cd8d543552da094511b3cb1c6a7b807eb9d210e",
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
      "stdoutSha256": "2f9c8835914e9021bba9a97745e0dbcd8305d7dd916ead6b065d2faa62f48628",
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
      "stdoutSha256": "ec242ee29acecf30a00641bf57ab41a3d1f62a8dbddbcf72b64d4d65fe78ca98",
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
      "stdoutSha256": "8c76a9853be9809115cea9a6dd6df3d558dde08a4b31630fc34a4e15d6b5d6a2",
      "stderrSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    }
  ],
  "nativeFixturePassed": false
}
```

All nine suites PASS, 102/102, zero fail/cancel/skip/todo, each suite and outer exit 0. Exact runner verifies core tree e9954d4a116b79ee73a84aa099a083c8ef694baa, workspace tree 54748f0f8ce07e54f2df2a635035bc1a0712ecfc, schema/test/runtime pins before execution. COMPLETE supports passage of the runner preflights. Includes 13 actual synthetic v16 application HTTP cases, three new reusable cases covering three distinct reminders across restart, later uncertain receipt fencing and resource deferral/cancellation/automatic polling. No real Windows effects; simulated receipts do not establish real multi-popup delivery. Existing 32-attempt synthetic budget unchanged. Prior overlapping 89 and 84 counts not additive. EV-0327 separate actual one-shot programmatic evidence retained; historical EV-0324 UNKNOWN unchanged. ADR-045 exact no-effect batch fulfilled and consumed, no replay. No product source change; local unpublished work unknown. R0.

## P4 closure review and proposed next decision

Reviewed fixed P4-M03/M04/M05 criteria in roadmap, original FX-14/15 fixtures and delivery matrix, current implementation guide, phase policy, EV-0308 host classification and product-first directive. P4 remains 2/5 implemented and verified, 1/3 formal checks, overall 13/33, packages 4/11. FX-14 requires installed native closed-app/offline/denied/sleep/resume/retry observations; FX-15 requires actual fallback/revision/completion/withdrawal and external duplicate prevention with native denial/reconciliation. M05 depends on all applicable checks. Existing fallback/management browser and HTTP evidence retained but target denial/external finality remain. Current native route parked: EV-0308 reference host Admin Approval Mode disabled; limited-token native route blocked, old grants consumed. No machine change or guard bypass. Another custom popup experiment would not close those original requirements.

Recommendation, not adopted: explicitly defer remaining P4 target acceptance while retaining all original criteria, dependencies, open gates and counts; permit bounded portable P5 documents/evidence work under ADR-024 only after owner sequence disposition. Delivery matrix P5 depends on P1/P2, not P4; phase-focus policy still holds progression until explicit owner decision. P4 remains open and must be revisited before applicable integrated acceptance/release. No simultaneous effectful P4 work, no scope reduction or credit transfer. Alternatively, keep P4 active and obtain a suitable authorized native test host or separately owner-managed environment disposition per EV-0308; any fresh native/installation effects require their own exact authority. No additional isolated custom notification experiments proposed. No production, configuration, UAC, installation, native replay, dependencies, hosted CI, deployment, release or A7 authority. No new execution authorized by this reconciliation.
