# EV-0417 | Independent Windows process observation and gated fixture bootstrap

Verified parent 4658d6ef49e5ce5b14d93738180d0899e0c45546; base tree bc97a279b18bc0b865c907215132778a3528092e. Existing ADR-024/035/050 source/no-effect scope; ADR-058 consumed. No interrupted operation; owner-local unpublished state unknown. EV-0412 152/152, EV-0415 31/31 and EV-0416 12/12 retained at exact prior pins, not replayed.

Implemented independent query-only native observer source using held process handles, process image/creation identity, same-user/session medium non-elevated tokens, query-only token rights, 100 ms sampled owned private bytes, reserve and zero exit checks. Nonce/role/PID protocol fences incorrect replies, replacement before settlement, pin mismatch and excessive resource report. Source connects observer to existing Windows platform factory and nonce-gated one-shot custody bootstrap; independent settlement required before reusing a role. Outer admission remains mandatory; observer samples its host/self and registered children only. Sampled peak is not a hard maximum or evidence of total engineering-shell consumption. Actual outer supervisor and full scenario/presenter wiring remain necessary. Hash verifies the protected file path, not a separate loaded-image attestation. No account/token mutation, OS configuration or effect issuance.

Actual Linux Node v22.16.0: 14/14 passed, zero failed/cancelled/skipped/todo. Nine isolated protocol tests used simulated observer replies. Five tests exercised actual harmless child launch/nonce marker, initial admission denial, nonzero exit, settlement denial and executable digest rejection. Neither native observer nor full Windows factory executed; native C#/Rust compile not performed. Local GitHub DNS unavailable; exact staged blob hashes independently match local tested sources. No repetition of unaffected regression, no new dependencies or cost.

Exact blobs:
- `research/probes/p4_ane_full_platform/ProcessObserver.cs`: `809f68b0292d37e0a009ca09f0e1672cd79044d3`
- `research/probes/p4_ane_full_platform/process_admission.cjs`: `84fbe7f5ef3d8d94ad4b2014809b391c1db6db1e`
- `research/probes/p4_ane_full_platform/process_admission.test.cjs`: `c8a8091b2977069eef59cbcc00f60fcb2143bc73`
- `research/probes/p4_ane_full_platform/windows_observer.cjs`: `d7a7e0a70106301e6e20b7e3fd1442f07c41918e`
- `research/probes/p4_ane_full_platform/windows_observer.test.cjs`: `60cbad54d8841b948e0146ed6f3c49cb45ff75b6`

Next: integrate presenter/supervisor and shared acceptance scenario with observer and clean restart; outer resource/deadline supervision, read-only owner-local toolchain/cache inventory, affected transport/ledger/host checks and one fresh bounded locked offline compile/target proposal. No prior authority replay. All original FX-14/15 terminated-process, native and ordinary-user evidence obligations remain. ANE 8/9 (88.9%), P4 2/5 (40%), formal P4 1/3, overall 13/33 (39.4%), packages 4/11 unchanged. R0. No CI, production, P5, A7 or release.
