# EV-0424 | Python alias preflight recovery

Parent 336df0fe1c6d3bafd78d17c394b67e097645e88b, tree e06456d620c7aad665dc9913fc70516b081db32c. Owner-returned EV-0422 corrected attempt terminated STOP/PREFLIGHT/PYTHON/PYTHON_IDENTITY, targetBoundaryReached false, noReplay true. Subsequent read-only diagnostic reports genuine per-user Python 3.12.3, WindowsApps application alias (version 0.0.0.0), and absent attempt directory. Previous scalar path correction allowed progression to Python substep. No build or target reached. No owner-identifying paths or screenshots published; local unpublished state inaccessible.

EV-0424: ADR-060 consumed by owner-returned STOP/PREFLIGHT/PYTHON/PYTHON_IDENTITY, targetBoundaryReached=false, noReplay=true. Read-only owner diagnostic reports genuine per-user Python 3.12.3 plus WindowsApps application alias, attempt directory absent. Previous scalar path check passed to Python substep; build and target not reached. No replay or machine modifications. Corrected source uses profile-relative explicit Python installation, retained scalar and runtime checks and read-only preflight mode. Fresh exact approval required for any build/target invocation.

Correction binds the observed per-user installation using Environment.GetFolderPath(LocalApplicationData) and Programs/Python/Python312/python.exe, not PATH cardinality. File existence, scalar no-reparse check, exact 3.12.3 x64 runtime probe and compiler checks retained. -PreflightOnly returns before ACL/workspace creation, build or target; it performs the existing read-only setup checks and reports PREFLIGHT_PASS or sanitized STOP. It does not prove cache/rights/compilation/target readiness. Full invocation still requires fresh exact authorization. Python driver changes only the required candidate parent. No native product or resource changes.

11 static exact-blob consistency checks passed (explicit path, existence, no automatic discovery, retained runtime and scalar checks, preflight switch and placement before creation, no-effect receipt and parent pins). Not PowerShell parser or runtime tests; no local Windows execution available. Prior EV-0422 and EV-0420 evidence retained, no new acceptance credit.

- `research/probes/p4_ane_full_platform/build_and_launch.ps1`: `e5157d67634b9f9dfe99748d5ffbe341ad9c9978`
- `research/probes/p4_ane_full_platform/build_batch.py`: `eb484017fd194e5eda7901a767973fd473099a28`

ANE 8/9, formal P4 2/5 and 1/3, overall 13/33,4/11 unchanged. R0.
