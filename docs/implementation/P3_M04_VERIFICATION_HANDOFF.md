# P3-M04 | EV-0250 m249 stopped, read-only diagnostic pending

m249 consumed: 37/580 owner-observed passes in four suites, fifth planning_proposals_store PROCESS_FAILED exit 1, 543 uncredited. See [EV-0250](../evidence/2026-12-12-EV-0250-p3-m04-runtime-stop.md). Do not run m249 again. Retain previous 37 passes at exact pins. In existing Administrator PowerShell run read-only diagnostic:

```powershell
wsl.exe -d Ubuntu-24.04 -- python3 -I -S -B -c "from pathlib import Path; p=Path.home()/'.academiq-p1-verification/qa/m249/attempts/planning_proposals_store'; print('STDOUT:'); print('\n'.join((p/'stdout.log').read_text(errors='replace').splitlines()[-8:])); print('STDERR:'); print('\n'.join((p/'stderr.log').read_text(errors='replace').splitlines()[-35:]))"
```

Share only sanitized synthetic error/stack and last PASS lines. No new test execution or file modifications. Cause not yet known; no speculative patch. Previous handoff retained at 33767e7101e8fc6c6756c9f27e55309baefca55a.

