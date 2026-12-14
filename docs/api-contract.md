# Platform REST contract for review

**Phase 03 offline API.** Express handles the operations below in memory. Events and downloads remain proposals. There is no network listener, browser transport or database. The [model handoff](inference.md) and generated task APIs are separate contracts.

## In-process conventions

- The server assigns `X-Request-Id` before parsing JSON. Responses use `{data}` except for health and 204. Errors use `{error: {code, message, request_id}}`. Keep messages safe for display. Never return password hashes, raw exceptions, source paths on the host or tokens in logs.
- Authenticate all project and job operations. Resolve their owner server-side, including for nested files and retries. Return 401 for missing authentication and 404 for absent or inaccessible resources. Use 400 for malformed requests, 409 for conflicts and 422 for unsupported input.
- Trim name and requirements. Use 1–80 and 1–4000 characters respectively. Require an explicitly supported platform. Drafts accept `web` or `mobile` and normalize their corresponding UI labels. Generation currently accepts only `web`.
- Use cursor pagination on project lists and job logs with `limit` from 1 to 100, default 20, descending creation time and ID for projects, ascending sequence for logs, and `{items, next_cursor}`. Return null when exhausted. Project cursors identify a row in the owned list. Log cursors identify a job and sequence. Pass the returned value unchanged in `cursor`.

## Operations

| Method and path | Input | Expected success |
| --- | --- | --- |
| GET `/api/health` | None | 200 minimal service status, no infrastructure details |
| POST `/api/auth/register` | name, email, password | 201 public user and temporary test token |
| POST `/api/auth/login` | email, password | 200 public user and temporary test token. Browser transport undecided. |
| POST `/api/auth/logout` | Current session | 204 after invalidation |
| GET `/api/auth/me` | Current session | 200 current public user |
| POST `/api/projects` | name, requirements, platform | 201 project with server-assigned id and revision |
| GET `/api/projects` | cursor, limit | 200 owned summaries with latest job status |
| GET `/api/projects/:id` | Project id | 200 owned project details |
| PATCH `/api/projects/:id` | Expected revision and editable fields | 200 updated revision, 409 on stale edits |
| DELETE `/api/projects/:id` | Project id | 204 after confirmed removal, 409 for active work. Retention policy pending. |
| POST `/api/projects/:id/generate` | JSON `revision` and `Idempotency-Key` header | 202 job id and status |
| GET `/api/jobs/:id` | Job id, optional log sequence cursor | 200 stage, status, attempts, timestamps, sanitized log page, result or error |
| GET `/api/jobs/:id/events` | Optional authorized stream | Deferred. Polling is the first proposal. Neither transport is approved. |
| POST `/api/jobs/:id/retry` | Latest failed job id, empty body and `Idempotency-Key` header | 202 new job linked by retryOf |
| GET `/api/projects/:id/files` | jobId for this project | 200 safe manifest with relative paths, sizes and checksums |
| GET `/api/projects/:id/download` | jobId for this project | Deferred to the export phase |

In-process tests pass an opaque one-hour token in `Authorization: Bearer <token>`. The session store keeps the token digest. Registration and login use test accounts only. PATCH accepts `revision` and at least one of `name`, `requirements`, `platform`. A successful edit increments the revision. Jobs retain their original input. Generation and retry keys accept 1–128 ASCII letters, digits, periods, underscores or hyphens. Job status includes `logs` with `items` and `next_cursor`.

The manifest alone does not provide file contents. Keep code viewing fixture-only until a bounded text retrieval design is reviewed. History, settings and dashboard aggregation need a separate API review if the project summaries prove insufficient.

## Job lifecycle

Only the internal adapter advances jobs. Version checks prevent stale updates. The table includes future worker requirements. Phase 03 enforces the transition graph, manifest checks, reported build and test evidence, and bounded corrections. There is no execution engine or lease scheduler.

| Current status | Allowed next status | Condition |
| --- | --- | --- |
| queued | analyzing, failed | Claim once with a worker lease or fail if the queue deadline expires. |
| analyzing | generating, failed | Record analysis and specification substeps. Reject invalid output. |
| generating | building, failed | Require a safe, complete manifest. |
| building | testing, correcting, failed | A successful build permits tests. Only a supported failure permits correction. |
| testing | succeeded, correcting, failed | Require independent passing checks before success. |
| correcting | building, failed | Count each attempted patch. Rebuild and retest after every change. |
| succeeded, failed | None | Terminal. A manual retry creates a new record. |

Use an atomic idempotency key scoped to project, operation and original job where applicable. The project ID and monotonically increasing revision identify the immutable accepted input. The same key and input return the original job. Reuse with different input returns 409. Never silently apply new project edits to a running job.

Allow one active job per project, at most three correction attempts and immediate failure on repeated identical errors, unsupported failure, timeout or safety violation. Future persistence must retain status, stage, sequence and lease owner with conditional updates. On restart, reclaim unclaimed queued work. Mark expired in-flight work failed with an interruption reason and require explicit retry. Reject stale worker writes. Stage deadlines and lease durations need measured budgets before execution. Cancellation is deferred.

## Verification

See the [Phase 03 report](phase-03.md) for current checks. Persistence across restarts, worker leases, execution and archive verification belong to later phases.
