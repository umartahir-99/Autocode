# Platform REST contract for review

**Phase 5.7 local API.** Express serves the operations below at `http://127.0.0.1:5000/api` using Atlas database `autocode_dev`. Offline tests use the in-memory store. Events and downloads remain proposals. See the [Postman and workspace checks](phase-05.md). The [model handoff](inference.md) and generated task APIs are separate contracts.

## Vite development routes

The development proxy at `http://127.0.0.1:5173` sends fresh requests to the same paths on port 5000. It omits cookies, forwards authorization only for logout and project operations, rejects redirects, sets `Cache-Control: no-store` and keeps CORS disabled. All writes require the exact local development host and origin. The proxy returns minimal responses without Express request IDs. The operations table below describes direct Express responses.

- GET `/api/health` takes no body. Expect 200 with `{"status":"ok"}` or 503. Health describes API availability at the last check. It does not ping MongoDB.
- POST `/api/auth/register` requires the exact development origin, `application/json` and a declared body size up to 8 KiB. Send only name, email and password. The proxy discards the token and user details. Expect 201 with `{"created":true}`, 409 for an existing email, 400 for invalid input or 503 when the result cannot be confirmed. No automatic retries.
- POST `/api/auth/login` accepts only email and password as JSON up to 8 KiB. Expect 200 with `data.user` containing id, email and name, plus `data.token`. Invalid credentials return 401. Development stores the public identity, token and original one-hour deadline in the tab's `sessionStorage`. Reloading restores a valid record before route checks and makes no additional login or `/api/auth/me` request. Express checks the token on protected requests.
- POST `/api/auth/logout` accepts a bearer token in the Authorization header with no body. Expect 204 after revocation or 401 for an invalid or expired session. The app clears tab storage before sending logout and warns if revocation fails. Expiry and a protected request returning 401 also clear the tab's session.

- GET `/api/projects` accepts a bearer token, no body and optional `cursor` and `limit`. The host must match the local frontend and any Origin header must match its origin. Express selects the owner from the session. The proxy returns 200 with `data.items` and `data.next_cursor`. Each item contains only `id`, `name`, `platform`, `status` and `createdAt`. Expect 401 for missing or expired authorization, 400 for malformed query fields and 503 for unavailable or invalid upstream data.

- POST `/api/projects` accepts name, requirements and platform (`web` or `mobile`). Expect 201 with the created draft.
- GET `/api/projects/:id` loads one owned project by UUID. Expect 200, or 404 when it is missing or inaccessible.
- PATCH `/api/projects/:id` accepts at least one editable field plus a positive integer revision. Expect 200 with the revised record or 409 for a stale edit.
- DELETE `/api/projects/:id` takes no body. The UI confirms before sending. Expect 204 or 409 for active work.

All project operations require the current bearer token. Project writes with bodies use JSON up to 32 KiB. Creation, detail and edit responses include only the summary fields plus `requirements`, `updatedAt` and `revision`. A 401 returns the user to sign-in. The client never automatically repeats a write after a lost response.

## API conventions

- The server assigns `X-Request-Id` before parsing JSON. Responses use `{data}` except for health and 204. Errors use `{error: {code, message, request_id}}`. Keep messages safe for display. Never return password hashes, raw exceptions, source paths on the host or tokens in logs.
- Authenticate all project and job operations. Resolve their owner server-side, including for nested files and retries. Return 401 for missing authentication and 404 for absent or inaccessible resources. Use 400 for malformed requests, 409 for conflicts and 422 for unsupported input.
- Trim name and requirements. Use 1–80 and 1–4000 characters respectively. Require an explicitly supported platform. Drafts accept `web` or `mobile` and normalize their corresponding UI labels. Generation currently accepts only `web`.
- Use cursor pagination on project lists and job logs with `limit` from 1 to 100, default 20, descending creation time and ID for projects, ascending sequence for logs, and `{items, next_cursor}`. Return null when exhausted. Project cursors identify a row in the owned list. Log cursors identify a job and sequence. Pass the returned value unchanged in `cursor`.

## Operations

| Method and path | Input | Expected success |
| --- | --- | --- |
| GET `/api/health` | None | 200 minimal service status, no infrastructure details |
| POST `/api/auth/register` | name, email, password | 201 public user and temporary test token |
| POST `/api/auth/login` | email, password | 200 public user and one-hour bearer token |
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
