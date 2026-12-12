# EV-0290 | P4 bounded v16 active epoch controller and FX-13 scenario

Parent 29af0650663eb191bd855cca3aaecce7ab9530fb; tree f4df3f60713a9aa9bd04debb5a7005c52f03a893. Retained agent source/test trees match live parent 7f18bc0f148e1a73f4abdc5df3fb7fb8d61423da / 3956895d8ac71c6f8d303542a88aa0e4a0c4bb89; state exact blob 2b561d5df575fced0454f36f6d5d95429881c301. Local documentation copies are not all byte-exact; authoritative documentation updated from pinned connector reads. No interrupted operation, owner-local custody unknown. ADR-024 portable A6 R0, no native calls, installation, CI, private transfer, release or A7. No scope/denominator change.

## Product increment

Explicit v16 trusted active controller uses sealed validation/copy and preservation of prior writable store; retains append-only selection journal and exclusive SQLite lease, extends epoch-bound command, scope-reader, preview and worker list/issue/record/recover facade. All four restored target kinds suppressed at activation with current target version; pending unissued schedules superseded, stale proposals/reviews invalidated. Worker generation high-water fence rejects issue from prior epochs. Conservative preflight and verified-copy recheck refuse unsettled schedule/cancel effects in either current or target store, including lost responses, registered-but-not-cancelled and unknown effects. No adapter finality inferred from timeout. Overlapping older snapshots requiring a generation jump are deliberately refused before copy; no fabricated rows or weakening of v15/v16 generation trigger. All v1-v16 migration definitions unchanged. Same-root trusted controller boundary only; arbitrary direct store opens, actual native adapter quiescence/finality and power-loss behavior not proven.

## Actual verification

Linux UID 0, Node v22.16.0, SQLite 3.49.1, actual disk-backed synthetic v16 databases and full adopted contract. Initial 0/5 caused by missing fixture custody workspace directories; corrected by using existing trusted custody initializer, no product guard weakened. Second 5/5; expanded four-target suppression coverage and verified-copy preflight, third 5/5. Final bounded four-worker regression run 424/424 across 35 suites, 13.049 s; all exit zero, 5 new controller cases and 419 affected reruns, not cumulative historical addition. Legacy private_backup 22 and restore_staging 21 counted from structured JSON, all individually passed. Other 381 checks from TAP/explicit markers.

New actual controller cases:
- Initial activation suppresses SESSION, TASK, ASSESSMENT, CUSTOM rules; preserves sealed generation, no old-generation issuance, profile mismatch refused.
- Initial target with UNKNOWN or registered/unsettled effects refused before active copy.
- FX-13 sequence: actual command creates generation 3 after restore suppression, revision creates generation 4; synthetic REGISTERED, cancel issued then response lost across restart; recovery marks UNKNOWN, no blind replacement/cancel replay, restore refusal while unknown, trusted synthetic final CANCELLED recorded once (duplicate identified), replacement issued once then settled ABSENT; command receipt replay exact. Safe switch to disjoint target, preserved prior backup, stale old epoch commands/worker operations rejected.
- Older overlapping target with high-water gap refused, old active state and journal unchanged across restart.
- Actual second process lease contention and child exits immediately before and after journal rename recover one correct selected epoch, replay committed activation.

FX-13 scenario evidence only: formal fixture status/roadmap acceptance unchanged. No actual OS adapter or production activation.

Exact changed blobs:
- src/portable/core/academic_activation.cjs ea8e6dd3afc1dd3fee8718e94e2af97403c36c39
- tests/portable/session_reminder_activation.test.cjs b1c7d586b877f6af30b647852d641c44924a6905

Native state validator and full Draft 2020-12 schema passed state blob efbecb2774d5b4dcb9bb9a96e5a83421abe8b17f, canonical digest 841baa4d97cdd4debaf76e602717ef2c73faea4c54a61cd149bd6259a84fb41f; Git diff check passed. Receipt placeholder existed during reference validation; final content published here. Synthetic fixtures/raw logs retained in ignored agent workspace, not owner-local or durable backup. Public source/tests/docs only.

## Remaining

Explicit trusted high-water jump for older overlapping restore, preserving ordinary generation trigger and all prior migration definitions; unresolved external effects fail closed pending trusted finality. FX-15 in-app fallback and applicable TG evidence. Native FX-14 held. P4 0/5 and 0/3; overall 12/33 and 4/11 accepted. No owner-local action pending.
