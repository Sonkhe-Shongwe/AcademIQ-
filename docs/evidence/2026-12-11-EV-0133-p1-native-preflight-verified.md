# EV-0133 | P1 Windows existing-environment preflight passed

Expected parent ebd7d45566ae2445323c17052f5c816770a2d2f3. Owner-pasted complete EV-0132 preflight output, final exit code 0 and P1_NATIVE_PREFLIGHT_PASSED. Exact published runner blob f5c43487781f933db5b777ff2433faf16a8445f0 independently reconciled. Nine PRESERVED_PIN_OK labels agree with runner declarations, REVIEWED_SELECTED_CACHE_ARCHIVES_OK 252. These are owner-reported local results, not independent local file-byte verification. No private paths or raw log republished.

## Observed results

- Windows version 10.0.26300, elevation 1, Python 3.12.3; local HEAD e356bf482dd112c293c403e9419f62a960cb9c87, tracked dirty 0, untracked present 0 at observation. Local checkout is not synchronized; preserve pinned Git archive workflow, do not reset/merge.
- Rustc 1.99.1 (58cf8f9c3 2026-10-13); Cargo 1.99.1 (5f94df478 2026-08-27); x86_64-pc-windows-msvc installed.
- MSVC x64 14.51.36231, Windows SDK 10.0.26100.0, WebView2 machine registration 158.0.4370.61. Available disk approximately 188.7 decimal GB. Registration and file discovery only, not actual linker/compiler or WebView execution.
- All nine prior artifact markers matched declared SHA256 identities:
- Cargo.lock: bd2c6b20e417ab30d4ebe76a8e4488816e28af6d84118696a4eb21ab1a6b4911
- store/Cargo.lock: 697ad05da12c7125a862e3839a858865cff412f520b8071df8e5a7992d154730
- integrated/Cargo.lock: 75fb975359b0f580fb1df43394862c16adcb0b945cb4319c5ffc09151252a4b0
- audit.json: 1a3acaf091e9e103ccefbe4bc0a7720ee5dcb856cd1bcd799328472dae75c157
- license-texts.zip: d86292b080c8eb7f4241c06da366f5b8936cf0cb7115d21884f9efaeeb476b0e
- build-review.zip: 4d1ac9ca85ccb7aa3a6693a40435796f7aadd969a0d9dd2b482389deec4c3e1c
- store/store-dependency-review.zip: 34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0
- packages/p0-candidate-001/academiq-p0-local.zip: 2810a75465cdd0cd64326adcbe30ac156a5edfca8e81c091adbe1bef382f17f3
- target/x86_64-pc-windows-msvc/debug/academiq-p0-m09.exe: e7678b712bded7858138da232a4ea50c9593c97fc08b8d3648ccd8c7cb8c77ec
- All 252 selected archived crate identities reported matching exact previous reviewed registry/package manifest. No missing prerequisite detected in this preflight. No build, dependency acquisition, installation, app launch or settings change by Python preflight; wrapper performs ordinary Git fetch and stages the pinned runner in ignored workspace. Extracted cache contents and actual selected graph/features still need checks before compile. No new dependency needed on evidence currently available; do not infer full production redistribution rights, ordinary-user operation or product runtime acceptance.

## Next

ADR-031 scope unchanged. Portable prerequisite EV-0131 passed; native schema candidate EV-0132 remains uncompiled. Proceed with distinct bounded P1 academic native implementation and relevant guarded custody/recovery/epoch/desired reminder operations, then actual FX-06 keyboard/archive/restart/restore and applicable TG05 target evidence, using the existing reviewed stack, exact offline locked graph and separate source/build outputs. No P0 rebuild, preflight replay, new installation/dependency acquisition, production, deployment, release, A7 or P2. P1 milestones 5/5 (100%), formal 2/3 (66.7%), overall 5/33 (15.2%), packages 1/11, all unchanged. No new runtime product tests or formal credit. R0. Connector-equivalent pinned state schema, identity, canonical digest, phase/package and 238 reference paths validated; native validator not executed.
