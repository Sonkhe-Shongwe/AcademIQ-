# EV-0365 | Native STOP reconciled; ANE session policy integrated

Expected parent `2beddb51f054ea3a49a51956b6dfb74fdcc267de`. Owner supplied screenshot of persisted EV-0363 wrapper terminal JSON (controller labels evidence EV-0361). Sanitized transcription:

```json
{
  "evidence": "EV-0361",
  "status": "STOP",
  "stage": "PREFLIGHT",
  "reason": "OBSERVER_NOT_READY",
  "taskIssued": false,
  "taskReadback": "NOT_ISSUED",
  "taskExit": null,
  "cleanupVerified": false,
  "helperSettlement": "NOT_ISSUED",
  "registration": "NOT_ISSUED",
  "permission": "UNKNOWN",
  "displayExecuted": false
}
```

EV-0365: EV-0363 terminal receipt owner-observed STOP/PREFLIGHT/OBSERVER_NOT_READY; taskIssued false, helper and registration NOT_ISSUED, display false. Controller stops before task creation; cleanupVerified false is not cleanup failure. ADR-049 parked, no replay or new native issuance. Raw receipt owner-local; screenshot is owner-reported evidence, not independent raw-file access. No task/registration cleanup required on this control flow; no permission claim or native credit. Clear interrupted operation; no replay. Historical failures, build and provenance preserved.

Implemented platform-neutral [session policy and wrapper](../../src/portable/core/ane_session_host.cjs) and explicit synthetic host profile in existing workspace. Reuses actual custom journal/host without changing SQLite custody, historical profiles or native behavior; no new OS adapter. Policy requires exact typed session/consent/quiet/presentation/resource flags, fails closed when missing/malformed, and refuses new attempts before the existing journal is called. Unsettled and halted states take precedence; 32-attempt synthetic cap retained. New UI reports policy and simulated state, no actual delivery claims. Trusted policy callback is a synthetic fixture interface, not persisted preferences or independently verified runtime resources. No CLI or default profile activation.

Executed 20/20 isolated V8 tests against exact function bodies emitted to source and test file [suite](../../tests/portable/ane_session_host.test.cjs); host delegate double only. Tests cover consent, quiet, hidden/exited, capability/resource denial, malformed/missing policy, deferral then resume, unknown/halted fences, budget, status, lifecycle and invalid host. Node test runner and actual integrated HTTP/UI/SQLite were not executed; connector environment has no repository network access in agent-local container. Existing EV-0329 102/102 not rerun or combined. Next targeted integration verification of new host/profile and UI using synthetic v16; no actual OS effects or production binding. Original FX-14/15, M03-M05 and fully terminated-process requirements open; P4 2/5, 1/3; overall 13/33, 4/11; R0. Local unpublished work unknown. Connector-equivalent schema/digest/identity/phase/reference and relative-link checks; no native validator.
