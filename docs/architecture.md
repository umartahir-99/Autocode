# AutoCode architecture for review

Phase 00 draft · [Decisions](decisions.md) · [API](api-contract.md) · [Model handoff](inference.md) · [Risks](threat-model.md)

## Workspace layout

As requested in Phase 01, `frontend/` holds the React web client foundation and `backend/` holds the Node.js server foundation. Each has its own package manifest and tests. The empty `AI/` folder is reserved for Track A. Keep model assets and training work there under partner control. Use `shared/` for reviewed message formats and examples. This layout does not authorize any runtime connection.

## What the first demonstration should prove

A user describes a task manager, chooses web and follows a generation job through analysis, file creation, build and independent tests. The result shows files, test evidence and any correction attempts. An authorized user can export a successful result once export is implemented. A failed run displays the failing stage and sanitized reason.

The **generated task manager** should let a person register, sign in and out, and create, list, view, edit, complete or delete their own tasks. Test with two accounts. A second account must never see or change the first account's tasks. This is the proposed first case. Further categories and the React Native version remain in scope.

The **AutoCode platform** manages its own accounts, projects and jobs. A generated app has separate accounts, sessions and storage. A platform identity never grants access to a generated app.

## Responsibility and sequence

| Step | Owner | Proposed behavior and evidence |
| --- | --- | --- |
| 1. Capture | Track B, React | Collect project name, requirements and supported target. Show accessible validation and preserve input on failure. See [screens](design-system.md). |
| 2. Queue | Track B, Express | Authenticate, verify ownership, validate inputs and take an immutable revision snapshot. Return a job ID without blocking on inference. |
| 3. Analyze | Track A, custom Transformer | Track A owns dataset, tokenizer, training from scratch, evaluation and inference. Only the approved requirements and capability selection enter the adapter. |
| 4. Validate | Track B, adapter | Begin with explicitly labeled offline fixtures. Validate the version, structure, platform, relationships, permissions and feature support. Reject unsupported requests before writing files. |
| 5. Generate | Track B, generator | If the specification approach is confirmed, render only approved templates into a new isolated job directory. Record a deterministic manifest. Revisit this boundary if Track A emits code. |
| 6. Verify | Track B, worker | Build and test in disposable isolation after approval. Keep independent checks for ownership, CRUD, validation and failure behavior. Stop if isolation is unavailable. |
| 7. Correct | Track B, worker | Classify supported errors, preserve patches, rebuild and rerun tests. Proposed ceiling of three corrections. Stop on repeated failure, security violations or unsupported errors. |
| 8. Deliver | Track B, results | Display evidence, expose a read-only manifest and authorize each export. Exclude credentials, dependencies and unsafe files. Provide interactive web and React Native previews tied to the same files. Each live preview environment requires separate isolation and approval. See [D22](decisions.md). |

Only Express may mediate platform access to storage and the inference adapter. The browser never contacts MongoDB or the model directly. The diagram below describes future responsibilities only.

```text
React web UI -> Express REST -> job coordinator -> adapter -> Track A
                      |               |              |
                 metadata         job record    validated spec
                                      |              |
                                   results <- worker <- generator
                                      ^         |
                                      |     bounded retry
                                      +-- evidence and manifest
```

## Data boundaries

| Proposed platform collection | Key fields | Invariants and suggested indexes |
| --- | --- | --- |
| Users | id, normalizedEmail, passwordHash, createdAt, updatedAt | Unique normalizedEmail. Never serialize the hash. |
| Projects | id, ownerId, name, requirements, platform, revision, specification, schemaVersion, timestamps | Index ownerId with updatedAt and id. Reject owner changes from the client. |
| GenerationJobs | id, projectId, revision, inputSnapshot, status, stage, provider, attempts, idempotencyKey, retryOf, timestamps, artifactRef, errorSummary | Index projectId with createdAt, and status with lease expiry. Scope deduplication by project and operation. |
| GeneratedFiles | jobId, relativePath, byteSize, checksum | Unique jobId and normalized relativePath. Source stays in isolated artifact storage. |
| ExecutionLogs | jobId, sequence, stage, severity, message, timestamp | Unique jobId and sequence. Sanitize before storage and limit size and retention. |

A generated **User** has its own id, unique normalized email and password hash. A generated **Task** has id, ownerId, title, completed and timestamps. A title is required after trimming, with a proposed maximum of 120 characters. Completion defaults to false. The server derives ownerId from the generated app session. The [example](../shared/examples/web.success.json) describes these business fields. The generator supplies identifiers, timestamps and credential handling.

## Failure and deployment assumptions

- The [API contract](api-contract.md) defines transitions and retry semantics. Persist each stage and evidence before reporting it. A stale lease must never allow two workers to publish the same job.
- Keep platform metadata, disposable generated test data and exported app data separate. Retention periods, encryption choices, resource limits, deployment locations and costs need review before use.
- Start offline. No hosting target, database URI, service port, browser origin or package source is selected. A local demo remains possible after specific approvals.
- React Native mobile generation is required. Agree on mobile examples with Track A before training targets are fixed. Phase 12 will choose Expo or React Native CLI and verify the generated app on Android. Do not silently translate mobile to web.
- The separate SRS, hardware capacity, schedule, model output type and partner sign-off are unverified. See [open decisions](decisions.md). No legacy Kotlin document was supplied.

## Review checklist

Confirm the first app and two-account test, the separation of platform and generated data, and the asynchronous workflow. Ask Track A to review the draft contract and the supervisor to confirm the model output approach. Preserve source-code examples in the dataset even if the model target is structured data.
