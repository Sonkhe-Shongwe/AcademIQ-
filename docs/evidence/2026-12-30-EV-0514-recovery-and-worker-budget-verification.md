# EV-0514 | Recovery, worker limits and acceptance

Parent `3c270ffc4e85d89b78e86e81af28fbb65ea30dd3`. The [original FX criteria](../implementation/A5_ACCEPTANCE_FIXTURES.json) and [AC register](../ACCEPTANCE_CRITERIA.md) govern the results below. Existing evidence retains its source and installer pins.

## Automated results

- **FX-29 / AC-05 and AC-06.** The ordinary-user Windows NTFS regression reproduced `BACKUP_REGISTERED_BLOB` after a malformed document was rejected. The v18 backup, validation, stage and sealed generation selection now preserve that rejection receipt, the accepted document and revision IDs, the curriculum item and AI consent. The only packaged custody files are the accepted blob and its manifest. The test also refused an incomplete bundle from within admitted custody and a later unexpected physical blob. The same targeted regression went from **0/1 to 1/1**.
- **FX-28 / AC-02, AC-06 and AC-08.** The ordinary-user Windows workspace uses one worker admission for signed extraction, rule processing and local AI, including PDF reading. Competing commands return `409 WORKER_BUSY` with an explanation. The regression previously returned a stale-version result after admission. The corrected path admitted exactly one of the competing requests, created exactly one additional job, allowed subsequent work and kept the confirmed assessment unchanged. The same journey verified consent, rule fallback, four review-only neural candidates, PDF evidence and worker reap through the existing HTTP entry point. TypeScript and the frontend build passed. One of the 14 shipped bundle files changed.
- **FX-30 / AC-08.** Five fresh processes each ran actual inference and returned four candidates. The warm rule and neural paths had explicit warm-up. The ordinary-user Windows source workload now uses byte-denominated budgets and starts benchmark inference after the first live process sample. The first attempt exposed missing live samples. The corrected run met all six resource predicates, with three workers reaped and nine live worker samples. The additional worker regression proved that an over-budget process peak with no live process sample withholds candidates after exit. The product worker needs no diagnostic sampler to enforce this check. Ordinary-user Chrome `159.0.8154.113` rendered the Local AI telemetry with `58.4 MB` from the recorded `58,437,632` bytes, showed the `250 MB` target and made zero external page requests.

| FX-30 measurement | Observation |
| --- | --- |
| Cold process and inference, 5 samples | 165.098 ms maximum, 53,026,816 bytes maximum RSS |
| Warm inference and rule, 5 samples each | 14.512 ms and 0.114 ms maximum respectively |
| Benchmark Node parent RSS, 1,500 ms idle observation | 64,913,408 bytes before and 63,893,504 bytes after |
| Observed worker WS and aggregate with benchmark parent | 62,025,728 and 124,235,776 bytes maxima |
| Observed worker private and system reserve | 28,172,288 bytes maximum private, 746,070,016 bytes minimum available |
| Static R0 scan | 198 files, zero paid SDK, secret or unapproved network matches. The pinned upstream PDF.js fetch path remained disclosed. |

The benchmark working-set aggregate covers the benchmark parent and inference worker tree. It uses the worker-reported peak plus parent RSS as a conservative fallback and excludes the diagnostic sampler and browser from that aggregate. The measured idle RSS belongs to the benchmark parent. Existing installed idle, extraction and operating-system evidence retains its original scope. These Windows tests used the retained pinned Node and custody worker, a synthetic workspace and an observed ordinary-user token. No installer was built, installed or run. R0 additional cost.

## Original fixture disposition

| Fixture | Verified evidence and precise remainder |
| --- | --- |
| FX-14 / P4-C02 | Installed closed, offline, denied, cancellation, retry and restart evidence retained. Physical sleep spanning the due time remains **deferred and unverified** under TG02-E05. Independent FX-14/TG02/TG05 adjudication remains open. |
| FX-27 / P8-C03 | **Nonapplicable** to the admitted Stage-1 route under ADR-080. Retain the unexecuted check in the 33-check denominator. The deterministic fallback remains applicable and verified at tested scope. EX-02 remains exploratory. |
| FX-28 / P9-C01 | Bounded integrated journeys and EV-0514 worker admission are engineering evidence. Formal adjudication is required for each adopted AC-01 through AC-12 family. Reuse the existing F-01 through F-04 and TG mappings. The physical reminder observation and production corpus sufficiency remain open. |
| FX-29 / P9-C02 | Ordinary-user NTFS sealed recovery, migration, fault coverage and accessibility evidence retained. EV-0514 fixes rejection-history backup and verifies stage selection. Independent adjudication of tested recovery, privacy and accessibility scope remains open. This run establishes sealed staging and selection. Live replacement of the active Windows workspace was outside the run. |
| FX-30 / P9-C03 | Decimal-byte limits, actual cold and warm inference, live work and process reap now verified at the ordinary-user source benchmark scope. Independent review must reconcile exact process scopes, broader workloads and retained installed resource evidence. Exact current installer testing is held. |
| FX-31 / P10-C01 | EV-0513 proves both retained installers and their immutable inputs. Independent licence, branding, model and toolchain adjudication remains open, along with current-source installer reproducibility after the packaging hold. |
| FX-32 / P10-C02 | Existing ordinary-user clean install, upgrade, rollback evidence, uninstall, data retention and native identity evidence retain their recorded pins. Current-build installer verification is held, TG02-E05 is deferred, and independent closure remains open. |
| FX-33 / P10-C03 | The release checklist, rollback and support evidence are available. An independent readiness decision remains required, with the applicable obligations above unresolved. Public distribution requires separate A7 authority. |

The failures reproduced before the fixes are retained at their original scope. Formal acceptance remains **9/11 packages (81.8%)** and **25/33 original checks (75.8%)**, with **6/7** earlier internal bounded findings and **9/9** supplemental ANE checks. The repository review records contained no new independent ADR-074 decision. Final packaging, portfolio preparation and public distribution remain suspended. [Consolidated review intake](2026-12-21-EV-0507-local-delivery-and-independent-review.md)
