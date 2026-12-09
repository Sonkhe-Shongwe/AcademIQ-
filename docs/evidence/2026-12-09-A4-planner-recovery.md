# EV-0020 | A4.2 truthful planner and selected-session recovery

Expected parent: 6e03ec4bf53e87bcbaf18b5274bdf18ad976cda1. A4-only synthetic preview, owner build-first direction. Requirements trace: C04.2, C06.1-3, AC-03/04/09. No implementation outside prototype. No private data or retired alternative accessed.

Observed: stress fixture advertised 12h planned while sessions total 15.5h and day caps total 18h; stress task hours did not reconcile; deadline mapping hardcoded two dates; recovery hardcoded one session and asserted infeasibility without confirmed alternative windows.

Delivered: explicit fixture calendar dates; deadline mapping by date with original precision; visible past-date work and daily/weekly allocation overload; derived allocated, available and unscheduled remaining hours; stress fixture has 12h daily caps and 9.5h unscheduled workload; individual eligible session recovery with confirmation, no invented slots, stale-target and replay guards. Completed and locked sessions, official dates and existing source evidence preserved. This is a conservative preview, not an optimizer.

Executed exact candidate fixture data/components/store/views and reusable qa-source.cjs runChecks function via connector JavaScript with mocked window/document, 33/33 passed:
- PASS standard render overview
- PASS standard render modules
- PASS standard render calendar
- PASS standard render changes
- PASS standard render explorer
- PASS stress render overview
- PASS stress render modules
- PASS stress render calendar
- PASS stress render changes
- PASS stress render explorer
- PASS standard allocated and unscheduled totals
- PASS standard calendar deadline precision
- PASS late calendar work surfaced
- PASS all eligible sessions have selection controls
- PASS locked/completed not offered
- PASS locked rejected
- PASS completed rejected
- PASS unknown rejected
- PASS specific selected session
- PASS second preview cannot replace first
- PASS cancel preserves whole dataset
- PASS selected recovery updates only selected block and totals
- PASS locked and completed preserved
- PASS official dates and statuses preserved
- PASS repeat apply inert
- PASS remaining count stays truthful
- PASS stale completed target fails closed
- PASS deadline mapping supports other fixture dates
- PASS change review revision relocates deadline
- PASS stress fixture capacity and workload reconcile
- PASS stress overload visible in planner and overview
- PASS per-day excess displayed
- PASS stress recovery recomputes totals
Also parsed browser QA script and application controller successfully (syntax only). Browser QA extensions authored but not executed; full DOM/layout/native/persistence tests pending. No CI activation, additional expenditure, installations, deployment or production credit. R0. Product 0/12, foundation 0/4, TG01-TG08 open. A4.2 in progress, A5 held. Owner-local synchronization since prior checkpoint not inspected; other clones excluded. Prior EV-0019 remains preserved.

Next: consolidate integrated verification, complete essential design interactions and seek adoption/phase grant only when required. No repetitive manual screenshots.
