# Phase 08 — Isolated build and test engine

**PARTIAL** · 2026-12-17 · [D47 and D48](decisions.md) · [Progress](progress.md)

## Objective and approval

Verify the Phase 07 task manager in disposable local isolation. D47 covers isolated execution with no external network, host credentials, shared database, host mounts or Docker socket inside the worker. The user confirmed that Docker Desktop now runs hello-world and that the new manifest says mock and unvalidated. Image and package downloads and the exact test database connection are separate pending decisions.

## Implementation

- [isolation.js](../backend/src/worker/isolation.js) checks the local Docker Desktop Linux pipe on Windows. It checks each file against the [reviewed Phase 07 snapshot](../backend/test/generator.snapshot.json), including paths, sizes and SHA-256 hashes. Unlisted files, links and manifest changes are rejected. Only verified bytes are sent to Docker over stdin.
- [docker.js](../backend/src/worker/docker.js) selects the local image ID and disables implicit pulls. The CLI arguments request non-root UID 1000, a read-only root, temporary storage, one CPU, 512 MiB memory, 96 processes, dropped capabilities and no network. The host accepts only fixed stage results and exit codes. Cleanup targets a unique run label and checks for remaining containers. Actual enforcement awaits Docker verification.
- [sandbox.mjs](../backend/src/worker/sandbox.mjs) is the container entry point. It checks source integrity again, parses backend JS, runs the fixed frontend build and backend test scripts, and requires a separate integration check. The broken and stalled scenarios affect only the disposable worker. The normal deadline is 120 seconds. The stall probe uses five seconds and requires evidence that the worker started.
- [application.mjs](../backend/src/worker/application.mjs) defines independent in-memory Express requests and MongoDB assertions for registration, sign-in, password storage, validation, task operations, account isolation and logout. The image recipe and the container-only database startup and integration entry point are pending. No database connection is configured.
- [Worker CLI](../backend/checks/worker.js), [package scripts](../backend/package.json) and [tests](../backend/test/worker.test.js) separate preflight from live verification. Updated the report, decisions and progress. No project data, sample, package lock or platform routes were changed.

## Verification and reproduction

Run from the AutoCode root. The check selects the most recent job directory. To specify one, append `--` followed by its actual UUID.

| Check | Expected | Observed |
| --- | --- | --- |
| `npm --prefix backend run worker:check` | Verify sample, engine and local worker image separately | 13 files matched for job `8ab686ae-98ef-43a7-b31f-c5ed331972e1`. Linux amd64 Docker 29.7.2 was reachable. BLOCKED with `WORKER_IMAGE_MISSING`. |
| `node --test backend/test/worker.test.js` | Reject changed files, unsafe options and incomplete evidence. Simulate timeout, cancellation and cleanup | PASS 6/6 |
| `npm --prefix backend test` | Backend regressions including worker checks | PASS 41/41 |
| `npm run test:integration` | Existing AutoCode account and project scenarios in memory | PASS 6/6 |
| Backend lint and format:check | No warnings or formatting changes required | PASS after correcting the URL import and formatting new files |
| `npm --prefix backend run worker:verify` | Successful generated build, tests and independent integration, failed broken build, enforced timeout and verified cleanup | NOT RUN. Worker image and disposable database setup pending. |
| Live cancellation, storage limits and preview security | Observe isolation in the runtime | NOT RUN. Preview disabled. |

The first simulated timeout took 120 seconds because the test clock did not intercept a destructured timer. Using the timer module directly fixed the test. The simulated results do not establish that Docker applied limits or removed a real container.

## Remaining decisions and risks

Docker had only hello-world cached and C: had about 5.9 GiB free at inspection. Check storage again before acquiring any images. Proposed separate preparation uses official Node and MongoDB images and integrity-checked locked packages, with no sample or credentials in the dependency build. Resolve and record image digests before use. The worker must stay offline during execution. Proposed MongoDB runs only inside the disposable worker with synthetic data. No Atlas access. Do not run generated code on the host.

For Phase 10, keep interactive previews on a separate origin with a dedicated short-lived worker per owner and job. Require owner authorization, short expiry, CPU, memory and network limits, teardown on expiry or logout, and tests proving that another account cannot access the session or AutoCode credentials. No preview connection has been approved or enabled.

## Acceptance

- [x] Verify the local engine and exact mock source bytes. Test worker policy and failure handling offline.
- [ ] Prepare the trusted worker image, local database bootstrap and isolated dependencies after approval.
- [ ] Run the good, broken, timeout and cancellation scenarios and verify resource limits, account isolation and cleanup in Docker.
- [ ] Review runtime evidence before proceeding to Phase 09 correction work.

**STOP** — live validation awaits the separate setup decisions.
