# P0 | Current target verification handoff

[EV-0108](../evidence/2026-12-10-EV-0108-recovery-pass-measurement-retry.md): installed startup and recovery marker passed at short fixture; incomplete measurement. P0 8/9, formal 0/3. Same installed candidate retained; prior two attempts must not be replayed.

## One guarded measurement retry (Administrator PowerShell)

Sync online. Run `python research/probes/p0_native/accept_p0_installed.py`. Runner validates both original attempts, existing installed payload/uninstaller and previous closed recovery DBs, uses fresh short ia-002 and acceptance-003. Disconnect only at the explicit prompt. In EACH launch wait for the TERMINAL prompt "Now use Tab/Enter or Space to run the checks." Alt+Tab to view terminal if covered. Only then return to app, confirm visible keyboard focus, activate via keyboard, wait for PASS, Alt+F4. Repeat second launch. Confirm observations truthfully. Reconnect when OFFLINE_JOURNEYS_COMPLETE appears. Guarded removal and data retention checks follow. Expected P0_INSTALLED_BATCH_PASSED. Preserve evidence on failure; no blind retry, reinstall or rebuild.

## Fixed finishing line

Original FX-01/02/03 and applicable TG01/05/07/08; reuse prior regression/recovery. Approved idle private <=350 MB, specialist increment <500 MB, reserve >=500 MB, one heavy job; latency descriptive. Two sequential elevated installed journeys do not prove ordinary-user compatibility, full cold/warm statistics, real upgrade, general long-path support or representative specialist workload. No P1 deferral, A7, release or private transfer. R0.
