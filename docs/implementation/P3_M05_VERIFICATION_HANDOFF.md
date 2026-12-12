# P3-M05 | EV-0258 browser stopped

[EV-0258](../evidence/2026-12-12-EV-0258-p3-m05-browser-stop.md): b256 consumed, first browser suite PROCESS_FAILED exit 1 after 8918 ms, zero credited /93. m256 462/462 retained, no replay of either stage. Original tested revision d29d0d8f08a6bdbf4c32bf4dd137366fe3e0030c. Obtain existing synthetic diagnostic traceback before fixing.

Administrator PowerShell in existing primary clone, read-only retrieval to clipboard:

```powershell
wsl.exe -d Ubuntu-24.04 -- python3 -I -S -B -c "from pathlib import Path; p=Path.home()/'.academiq-p1-verification/qa/b256/attempts/calendar_workspace_browser'; print('STDOUT:'); print('\n'.join((p/'stdout.log').read_text(errors='replace').splitlines()[-30:])); print('STDERR:'); a=(p/'stderr.log').read_text(errors='replace').splitlines(); print('\n'.join(a if len(a)<=100 else a[:65]+['[middle omitted]']+a[-35:]))" | Set-Clipboard
```

Review clipboard for sensitive local details, then share sanitized traceback and PASS lines. No raw private logs published, no rerun or new setup. Original instructions preserved at EV-0256 and EV-0257. R0.
