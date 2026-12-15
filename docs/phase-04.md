# Phase 04 — MongoDB Atlas persistence

**READY FOR REVIEW** · 2026-12-15 · [Approval D29](decisions.md)

## Objective and scope

Persist the Phase 03 backend in MongoDB Atlas with an isolated test database. The user approved the Phase 04 proposal, Mongoose download and backend connection to the selected Atlas cluster. The React app, browser, API listener and AI remain outside this scope.

## Implementation

- [Atlas setup](../backend/src/atlas.js) reads only `MONGODB_URI` from the local backend environment file. It validates the Atlas host and URI options, uses TLS, pings the selected database and initializes collections and indexes. `openAtlas()` returns the Express app, store, models, database name and a close function. A connection failure stops startup. Development uses `autocode_dev` and checks use `autocode_test`.
- [Models](../backend/src/models.js) define users, sessions, projects, generation jobs, file metadata and execution logs. Unique indexes cover normalized email, session digests, IDs, submission keys within an operation, paths within a job and log sequence within a job. Owner and timestamp indexes support project and job reads. The session expiry index handles cleanup. Token lookup also checks the expiry time.
- [MongoDB store](../backend/src/mongo-store.js) checks ownership, compares revisions, stores input snapshots and uses transactions to keep related job, file, project and log writes together. Project deletion rejects active jobs and removes dependent records. The [offline adapter](../backend/src/store.js) and MongoDB adapter share [authentication and job rules](../backend/src/domain.js).
- Updated the backend package manifest and lockfile, environment example and formatter exclusions. Created a private, Git-ignored `backend/.env`. Added [offline adapter tests](../backend/test/atlas.test.js), extracted the existing [in-process request helper](../backend/checks/client.js) from [API tests](../backend/test/api.test.js), and added the two checks below. Updated the README, progress and decision records.

## Setup and verification

Use an Atlas database user with read/write access limited to the two AutoCode databases and allow the current public IP. Keep credentials local. Paste the full Atlas Node.js driver string after `MONGODB_URI=` in `backend/.env`. Replace the password placeholder with the database password, percent-encoding reserved characters in the password. Keep the slash after the host and leave the database name blank. The backend selects the database explicitly.

Run these from the workspace root, in order.

| Command | Expected | Observed |
| --- | --- | --- |
| `npm.cmd --prefix backend ls --depth=0` | Pinned Mongoose installed | PASS, 9.13.5 installed with lifecycle scripts disabled |
| `npm.cmd --prefix backend run lint` and `npm.cmd --prefix backend run format:check` | No warnings or formatting errors | PASS |
| `npm.cmd --prefix backend test` | Offline regressions, schema, query, credential handling and configuration checks | PASS, 19 tests passed |
| `npm.cmd --prefix backend run db:check` | [Development ping and index initialization](../backend/checks/database.js) | PASS, Atlas acknowledged the ping and initialized indexes in `autocode_dev` |
| `npm.cmd --prefix backend run test:db` | [Persistence checks](../backend/checks/persistence.js) using two random synthetic accounts | PASS, authenticated requests, project ownership, revision checks, duplicate submissions, job transitions, fresh-process reads, deletion and scoped cleanup in `autocode_test` |
| Live index and cleanup inspection | Match schema keys, uniqueness and session expiry against Atlas | PASS, six collections and 13 declared indexes verified in each database. Zero matching synthetic accounts remained in the test database |
| `git check-ignore -v backend/.env`, tracked file check and targeted text scan | Environment file ignored and untracked, no real URI included in code or documentation | PASS, no populated Atlas connection strings or private key patterns found in scanned project sources and documentation apart from the excluded synthetic URI test |

The live suite checks registration, duplicate emails, login and logout, project edits, isolation, concurrent requests, retry and job history. It closes the connection and starts a fresh Node process to read the saved session, project, logs and file metadata before deleting the test project. Cleanup targets the two random test emails and their linked records. A process interruption or lost connection can leave test records behind. No database is dropped.

## Limits and rollback

The live checks exercised Express in process with Atlas. The restart check used a fresh Node process and the same Atlas database. Job evidence was supplied by the test. No generated code ran. Both database connections were closed. The original `createApp()` keeps the memory adapter for offline use. Close the Atlas connection and use that factory to return to memory without removing Atlas data.

## Next phase proposal

After review, propose the Phase 05 listener and browser connection details separately. Start with registration, login, logout and session expiry, then verify project CRUD and account isolation after reload before enabling job polling. The frontend remains disconnected and no new browser or network permissions are assumed.
