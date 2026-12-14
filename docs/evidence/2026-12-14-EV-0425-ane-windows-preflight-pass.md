# EV-0425 | Windows read-only preflight passed

Verified exact EV-0424 candidate `be59de854a1a77c6a8c163016a66ccf5448a9e29`, tree `f13963bda70a0810cda458ced75f7b8738a6b387`, entrypoint blob `e5157d67634b9f9dfe99748d5ffbe341ad9c9978`. Owner-returned Administrator Windows PowerShell 5.1 screenshot shows successful fetch, exact entrypoint pin check and invocation with -PreflightOnly. Sanitized terminal receipt:

```json
{"status":"PREFLIGHT_PASS","revision":"be59de854a1a77c6a8c163016a66ccf5448a9e29","python":"3.12.3 x64","attemptExists":false,"targetBoundaryReached":false}
```

Receipt and pinned source establish successful initial preflight (repository/path checks, explicit Python runtime, compiler signature requirement and scalar path self-check) at owner-observed scope. Previous two preflight failures retained. No build workspace created, compilation, affected regression or ordinary-user target reached. No independent access to owner-local machine/cache/rights or unpublished state. No personal paths or screenshot published. Source unchanged; no new acceptance credit. Full batch still requires fresh exact approval under unchanged ADR-059 scope; ADR-059/060 consumed. ANE 8/9, P4 2/5 and 1/3, overall 13/33 and 4/11. R0.
