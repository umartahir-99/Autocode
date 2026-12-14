# Phase 03 — Offline backend domain and REST API

**READY FOR REVIEW** · 2026-12-14 · [Decision D27](decisions.md)

The user approved the offline backend proposal. The earlier completion claim was premature. It left out retries, logs, manifests, pagination and contract checks. Early tests briefly opened temporary loopback ports outside the offline scope. Those tests closed their servers and have been replaced. The current tests pass readable in-memory messages directly to Express. No listener, browser, service, new dependency or configuration is needed.

## Delivered

- [App](../backend/src/app.js) and [controllers](../backend/src/api.js) implement 14 method and path combinations in the [API contract](api-contract.md). The existing health handler remains minimal. Request IDs apply to JSON parsing errors as well as normal responses.
- [Validation](../backend/src/validation.js) enforces request shapes, limits, revisions, pagination and submission keys. Edits cannot reassign ownership. Inaccessible records return 404.
- [Storage adapter and model schemas](../backend/src/store.js) define the six record types in JSDoc. Pass a store to `createApp({store})` to replace the memory implementation. The API awaits storage operations. Each instance starts empty.
- [Job rules](../backend/src/jobs.js) keep transitions internal. Submissions preserve the original input and revision. An identical key within a project and operation returns the same job. A retry creates a linked record for the latest failed job at an unchanged revision. One active job is allowed per project.
- Job reads include sequenced, paginated logs from known stages and error codes. Only successful jobs expose relative file names, byte counts and SHA-256 metadata for the specified project. File contents, ZIP export and event streaming are outside this phase.
- Updated [API tests](../backend/test/api.test.js), added [job tests](../backend/test/jobs.test.js), adjusted backend ESLint globals and refreshed the API contract, decision log, progress and README. Removed the public job transition operation and local HTTP test helper.

## Verification

| Check from the workspace root | Expected and observed | Result |
| --- | --- | --- |
| `npm.cmd --prefix backend run lint` and `npm.cmd --prefix backend run format:check` | No errors or style warnings after formatting | PASS |
| `npm.cmd --prefix backend test` | 14 passed, zero failed or skipped. Includes login failure, duplicate registration, logout, expiry, malformed and oversized JSON, scoped pagination, CRUD, stale edits, duplicate submissions, retries, and ownership for jobs, logs and files | PASS |
| State and metadata tests in the same run | All eight states checked against every target and an unknown target. Reject stale writes, unsafe paths, unsupported or repeated corrections, missing build evidence and incomplete tests. Verify timeout and the three-correction limit | PASS |
| Separate offline Node check against [Draft 7](../shared/schemas/inference.schema.json) | Used the existing local Ajv installation from ESLint for this check only. All seven [fixture expectations](inference.md) matched. Invalid version and extra field failed structurally. The wrong platform and stack pair failed semantically. Checked bindings, ownership, title and requirements bounds | PASS |
| Source inspection and static scan of backend source, tests and frontend source | No listener, HTTP client call, MongoDB wiring, external URL or obvious secret pattern found. This targeted scan is limited to the inspected files and patterns | PASS |

## Limits and next decision

The offline tests use synthetic credentials, salted scrypt hashes and opaque one-hour bearer sessions with token digests in memory. These are implementation choices for testing. Browser authentication transport and production policy remain undecided. State is lost at restart. The timeout sweep requires an explicit call. There is no scheduler or worker. Jobs stay queued until an internal caller supplies stage evidence. Tests supply that evidence without executing generated code. Mobile drafts are supported and mobile generation returns 422.

The next proposal is Phase 04 persistence. After review, choose a local or hosted MongoDB instance, Mongoose version, environment key, isolated test database, indexes and access controls. Verify unique emails, ownership, job and log retention, restart behavior and cleanup on test data only. Database access and new dependencies require separate approval. The frontend stays disconnected until Phase 05.
