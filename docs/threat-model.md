# Threat model for design review

These are planned controls and future acceptance tests. No protections have been implemented or tested against running services in Phase 00.

| Boundary and risk | Design response | Future evidence |
| --- | --- | --- |
| Browser to platform, stolen or forged sessions | Select hashing, session lifetime, cookie flags and CSRF protection before implementation. Use generic login errors and limit attempts. | Reject expired sessions, invalid requests and cross-origin writes. Confirm logout revokes access. |
| User to project, job or export, cross-account disclosure | Derive ownership from the authenticated account on every lookup including child artifacts. Deny by default. | Two users cannot read, change, retry or download each other's work. |
| Requirements to inference, private input disclosure | Bound input size. Exclude account, session and database data. Explain future processing and sanitize logs. | Inspect adapter fixtures for unnecessary fields. Check timeout and unavailable provider behavior. |
| Model to generator, unsafe or inconsistent output | Treat output as untrusted data. Validate versions, identifiers, permitted features, relationships and binding consistency. Reject unknown fields and unsupported combinations. | Run malformed and mismatched examples. Ensure rejection happens before file writes. |
| Generator to filesystem, unsafe paths or collisions | Use a fresh job root. Reject absolute and parent paths, symlinks, reserved names and normalized duplicates. Keep source outside the platform tree. | Simulated invalid manifests fail without changing earlier jobs. |
| Generated code to worker, host access or resource exhaustion | Stop without approved disposable non-root isolation. No host credentials, privileged mode or Docker socket. Limit mounts, network, time, memory and CPU. Separate dependency acquisition from execution. | In Phase 08 verify timeout, resource enforcement, restricted access and cleanup with approved isolated tests. |
| Worker to correction, false success | Require independent assertions. Preserve the original and changes. Restrict fixes and attempts. Never weaken tests or authorization. | Supported repair passes a fresh run. Repeated, unsupported or unsafe failures stop. |
| Queue to stored evidence, duplicates or stale writes | Bind requests to revisions and deduplication keys. Use expiring leases and conditional writes. | Replay, crash and restart tests show one authoritative result. |
| Logs and previews to browser, script execution or leaks | Render source and diagnostics as escaped text, redact sensitive data, bound output and keep execution disabled until a separate preview environment is approved. Never execute generated scripts on the AutoCode origin. | Check special characters render literally and sensitive markers never reach logs. Verify that web and mobile previews cannot read platform credentials or another user’s data and that access ends on expiration. |
| Artifact to user, unsafe archive or private data | Recheck ownership, path safety and checksums. Exclude secrets, dependencies and unrelated files. | Compare an authorized archive against its manifest and check a different account is denied. |

Before deployment, settle retention and deletion, provider access, backups, costs and incident ownership. Treat platform storage, generated app storage and temporary test databases as separate trust boundaries.
