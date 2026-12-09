# A3 | Threat model and privacy architecture

Proposed threat model, not security assessment, compliance finding or verified controls. [Governing privacy policy](../SECURITY_PRIVACY_AND_DATA_CUSTODY.md); [contracts](APPLICATION_CONTRACTS.md); [recovery](CONSISTENCY_AND_RECOVERY.md).

Assets: academic records and deadlines, copyrighted/private documents, extracts and source indexes, backups, source integrity, session/reminder history, provider credentials, application update integrity. Actors: student/local account, untrusted document author, malicious content/model output, compromised dependency, other local process, external provider. Initial scope single local workspace; no multi-tenant server, institutional integration or remote sync. Local admin/compromised OS cannot be assumed contained; device theft/OS storage protection and encryption require explicit policy.

| Threat | Proposed control | Verification |
| --- | --- | --- |
| Renderer compromise or injected content | Narrow command allowlist, strict payload validation, no unrestricted shell/SQL/network/path access, safe text rendering and CSP, least-privilege Tauri capability design | Negative IPC and injection tests, inspect actual bundled config |
| Malicious PDF/OCR/document | Bound file size/count/time/output, parse in isolated worker where feasible, no macros/embedded commands, reject invalid paths/links, do not open arbitrary attachments | Malformed fixture and path/resource tests, verify actual OS limits |
| Prompt injection or forged AI facts | Document/model text data only, no tool execution/DB writes, scoped anchors, typed candidate validation, explicit student review | Adversarial synthetic corpus; forged structured candidate must not bypass review |
| Wrong-module access or stale command | Core validates ownership, same-scope references, version and idempotency keys; DB constraints | Cross-module, stale, duplicate and race fixtures |
| Private data exposure | Private app store, restricted file permissions, no public raw artifacts or telemetry; secret redaction; provider opt-in with rights/terms/cost check | Git/public artifact scan and data-flow review |
| Credential leak | OS credential storage candidate or no persistent key until approved; never in renderer logs, DB exports or Git | Secret lifecycle and redacted-error checks |
| Resource exhaustion | Single bounded heavy job, bounded IPC/parsing/inference, timeout/cancel/reap, headroom checks | Target profile measurements and failure injection |
| Lost/corrupt data | Transactional records, staged blobs, verified backup/restore, migration safety and native reconciliation | TG05 recovery scenarios |
| Obsolete or private notification | Generation-aware cancel/schedule, user choice of generic lock-screen message, no private document text in notification, report unknown delivery | TG02 installed native tests, revision/permission cases |
| Supply-chain compromise | Pin versions and integrity, dependency/maintenance/license audit, minimal packages, reproducible builds and review of installers | TG01/TG08; no release approval implied |

External AI default disabled. Approval must specify provider, purpose and permitted source scope, applicable privacy/rights and R0; send minimum necessary chunks, no hidden fallback. No assumption existing consumer subscription grants API or redistribution rights. Sensitive source retention, derived data deletion, backup retention and audit log policy must be finalized before distribution. Delete vs archive explicit; recovery/history preservation not blanket retention forever. No compliance certification or legal clearance. Security residuals R-01/02/03/05/09/10/11 open; actual capability/sandbox, encryption and updates remain conditional. Verification mapped AC-06/05/08/10/11; no security test passed.
