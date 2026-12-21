# Phase 05 — Frontend and backend integration

**PARTIAL** · 2026-12-16 · [Decisions D30–D44](decisions.md) · [Progress](progress.md)

## Step 5.1 — Local API for Postman

Verify the Atlas-backed API independently before connecting React. The approved server binds only to `127.0.0.1:5000`. The [server](../backend/src/server.js) waits for the existing [Atlas setup](../backend/src/atlas.js) to ping `autocode_dev` and initialize indexes before listening. It rejects unexpected Host headers, reports a busy port and closes the database on shutdown. After five seconds it closes remaining HTTP connections.

The [backend package](../backend/package.json) adds `dev`. The [Postman collection](AutoCode.postman_collection.json) contains two read-only requests with assertions. The [README](README.md), [API contract](api-contract.md), decision log and progress tracker reflect the new listener. No dependencies or files were removed. No frontend code, database settings or AI files changed.

## Run the checks yourself

1. Keep the [existing Atlas configuration](phase-04.md) in `backend/.env`. From the project root, run `npm --prefix backend run dev`. If already in `backend/`, run `npm run dev` instead. The root `npm run dev` starts only the frontend.
2. Wait for `AutoCode API ready at http://127.0.0.1:5000/api (autocode_dev)`. Leave that terminal open. If the port is busy, check the health endpoint and the terminal that owns the existing server before starting another copy.
3. In Postman, import [AutoCode.postman_collection.json](AutoCode.postman_collection.json) and send both requests. Alternatively, send each GET below with **No Auth** and no body. Use the exact IP shown.
4. Check the results below. Stop the backend with Ctrl+C when done. If Windows prompts to terminate the batch job, enter Y.

| Request | Expected response |
| --- | --- |
| GET `http://127.0.0.1:5000/api/health` | 200 and `{"status":"ok"}` |
| GET `http://127.0.0.1:5000/api/projects` | 401 with `error.code` equal to `UNAUTHORIZED`. The error request ID matches the response header. |

Health checks whether Express is running. For a separate Atlas ping and index check, run `npm --prefix backend run db:check` from the project root. Keep credentials out of Postman. The checks above create no records. Manual registration or project creation would persist data in the development database.

## Verification log

| Check | Expected | Observed |
| --- | --- | --- |
| Backend `npm.cmd run lint` and `npm.cmd run format:check` | Clean | PASS |
| Backend `npm.cmd test` | Offline tests pass | PASS, 19 of 19 |
| Backend `npm.cmd run dev` and `netstat -ano -p tcp` | Atlas ready, loopback only | PASS, `autocode_dev` and `127.0.0.1:5000` |
| Second start while running | Clear error, original API stays available | PASS, duplicate exited with code 1 |
| Node HTTP checks using the collection URLs | Responses above, no caching or CORS grant | PASS, 200 and 401, request IDs verified |
| Unexpected Host header | 400 | PASS |
| Ctrl+C and port inspection | Close HTTP and Atlas, release port | PASS, close confirmed and no listener remained |
| User review in Postman | Both collection tests pass | NOT RUN, manual review pending |

## Step 5.2 — Workspace health check

Under D31, the [workspace header](../frontend/src/App.jsx) uses the [API client](../frontend/src/api.js) once when the workspace opens and again on **Check API again**. The status describes the last check. There is no polling. Leaving the workspace cancels the client request. [App.css](../frontend/src/App.css) puts the control on its own row on narrow screens.

The [Vite development proxy](../frontend/vite.config.js) accepts only GET `/api/health` with no query or body. It makes a fresh GET to `http://127.0.0.1:5000/api/health` with the destination Host header. No cookies, authorization or input pass through. CORS stays disabled. The proxy times out after four seconds and the client after five. The workspace remains available on failure. The offline build excludes the client call and control.

Added [health tests](../frontend/test/health.test.js) and extended [offline rendering tests](../frontend/test/react.test.js). Updated the [README](README.md), [contract](api-contract.md), progress tracker and decision log. No packages, backend changes, account records or AI changes were needed.

### Verification

| Check | Expected | Observed |
| --- | --- | --- |
| Frontend `npm.cmd run lint` and `npm.cmd run format:check` | Clean | PASS |
| Frontend `npm.cmd test` | Client, proxy, offline rendering and existing tests pass | PASS, 28 of 28 |
| Simulated outage and recovery | Proxy returns 503, client handles failure and accepts a successful retry | PASS in offline tests. The existing backend stayed running. |
| Proxy restrictions | Reject other API routes, queries, methods and bodies. Drop browser credentials. | PASS in offline tests |
| Root `npm.cmd run dev` and Node HTTP requests | Vite serves the workspace and the client reaches Express | PASS, port 5173, HTTP 200 with minimal JSON, no caching or CORS grant |
| Frontend `npm.cmd run build` and file inspection | Relative local assets and no health call | PASS, local stylesheet and classic script verified |
| Browser layout, keyboard operation, retry and file opening | Check manually below | NOT RUN, browser operation reserved for the user |

### Manual review

1. Keep the backend running on port 5000 or start it once with `npm --prefix backend run dev` from the root.
2. In another terminal run `npm run dev` from the root. Open the [dashboard](http://127.0.0.1:5173/#/dashboard). Confirm **Checking API…** changes to **API online**. The initial status may be brief.
3. Stop your backend with Ctrl+C. Use Tab to focus **Check API again** and press Enter. Expect **API unavailable**. Confirm workspace navigation still works.
4. Restart the backend, wait for the ready message and check again. Expect **API online** without reloading. Check the header at desktop, tablet and phone widths.
5. Open [the built file](../frontend/dist/index.html) directly and choose **Open workspace**. The dashboard should open without the status control or a health request.

To roll back 5.2, remove the development middleware, API client, workspace control, related styles and tests, then rebuild. To disable 5.1, stop the backend. Removing the backend dev script and server entry restores the previous startup behavior without changing Atlas data.

## Step 5.3 — Development registration

Under D32, [App.jsx](../frontend/src/App.jsx) enables [Sign up](http://127.0.0.1:5173/#/register) only during development. [Register.jsx](../frontend/src/pages/Register.jsx) and [validation](../frontend/src/projects.js) check the same limits as Express. The form disables submission while waiting, flags duplicate emails, handles unconfirmed results and clears the fields on success. It reuses existing styles. The file preview keeps registration disabled.

The [API client](../frontend/src/api.js) submits name, email and password to POST `http://127.0.0.1:5173/api/auth/register`. The [Vite proxy](../frontend/vite.config.js) forwards only those fields to POST `http://127.0.0.1:5000/api/auth/register`. It checks the local origin, limits the JSON body to 8 KiB, omits cookies and authorization, and discards the Express token and user details. CORS remains disabled. The proxy and client time out after 10 and 12 seconds respectively. A lost response can occur after an account has been saved.

Live submissions store a development account with a password hash in `autocode_dev`. Express also creates a one-hour session whose token never reaches the browser. Use a unique test password. The browser’s Network tab can show the submitted password, so keep request bodies private.

Added [registration tests](../frontend/test/auth.test.js) and updated [React](../frontend/test/react.test.js) and [health](../frontend/test/health.test.js) tests. Updated the README, API contract, decisions and progress. No dependencies, backend code, database settings or AI files changed.

### Verification

| Check | Expected | Observed |
| --- | --- | --- |
| Frontend `npm.cmd run lint` and `npm.cmd run format:check` | Clean | PASS after formatting Forms.jsx |
| Frontend and backend `npm.cmd test` | Offline suites pass | PASS, 35 frontend and 19 backend |
| Frontend `npm.cmd run build` and asset inspection | Offline build contains no API routes | PASS |
| Node in-process check using the frontend client, fresh Vite middleware and Express memory store | Account created, no token returned, case-insensitive duplicate and invalid password handled | PASS, 201, 409 and 400 |
| Simulated service failure, lost response and restrictions | Safe message state, no automatic retry, reject unrelated requests | PASS in offline tests |
| Empty input through freshly loaded Vite middleware to the local API | Reject without creating an account | PASS, 400 |
| Empty input through the older Vite process on port 5173 | Reject with 400 | Initial check returned 404. The user later confirmed successful registration. The original empty-input check was not repeated on that process. |
| Live registration and Atlas storage | Account saved with a password hash | PASS, confirmed by the user on 2026-12-15 |
| Browser validation, duplicate email, outage, layout and keyboard checks | Verify manually | User results unconfirmed |

### Manual review

1. Keep both servers running and open [Sign up](http://127.0.0.1:5173/#/register). If an older Vite process returns 404 for registration, restart the frontend with `npm run dev` and reload the page.
2. Submit blank fields, an invalid email and a short password. Expect field errors and no request. Check that the keyboard focuses the first error.
3. Submit a new test name, a unique test email and a disposable password of 8–256 characters. Expect **Account created** and no automatic sign-in. The response should be 201 with only `{"created":true}`. This creates a persistent development account.
4. Reload the sign-up page and submit the same email again. Expect 409 and an inline email error. Stop the backend and submit again. Expect an unconfirmed result. Restart the backend after this check.
5. Confirm that the offline registration and sign-in forms stay disabled. Check the form at desktop and mobile widths.

To roll back registration, remove the registration handler from the proxy and client, disconnect the form and restart Vite. Existing accounts stay in Atlas.

## Step 5.4 — Sign-in and logout

The user approved both development connections under [D33 and D34](decisions.md). The [Vite proxy](../frontend/vite.config.js) forwards these POST requests from `http://127.0.0.1:5173` to the same paths on `http://127.0.0.1:5000`. It checks the development origin, rejects redirects and omits cookies. CORS stays disabled.

- **5.4a** sends email and password to `/api/auth/login`. On success the [client](../frontend/src/api.js) accepts the public identity and bearer token. The one-hour deadline starts at submission. [App.jsx](../frontend/src/App.jsx) rechecks it on focus and visibility changes. Under D43 a refresh preserves the original deadline.
- **5.4b** sends the current bearer token to `/api/auth/logout` with no body. A 204 confirms revocation. A 401 means the session is no longer valid. The app also signs out locally on a network error and warns that the server session may remain active.

[The shared account form](../frontend/src/components/AccountForm.jsx) handles pending requests, invalid credentials and connection errors. Registration offers a sign-in button after confirmation. The workspace header shows the account name and **Sign out**. The [home page](../frontend/src/pages/Home.jsx) offers a signed-in user a dashboard shortcut.

Renamed the registration tests to [auth.test.js](../frontend/test/auth.test.js) and expanded [React tests](../frontend/test/react.test.js). Updated the README, API contract, decisions and progress. No backend changes, new dependencies, CSS files or changes to AI.

### Verification

| Check | Expected | Observed |
| --- | --- | --- |
| Frontend lint, formatting and build | Clean, API paths excluded from the offline bundle | PASS |
| Frontend and backend `npm.cmd test` | No failures | PASS, 41 frontend and 19 backend |
| Node in-memory client, Vite and Express check | Reject incorrect password, accept correct one, revoke and reject token reuse, expire after one hour | PASS using a temporary memory store and a controlled clock |
| React in Node with simulated DOM and fetch | Clear rejected password, show account, handle successful and failed logout, expire on focus and forget identity on remount | PASS |
| Empty requests on the existing port 5173 | New middleware rejects invalid login and unauthenticated logout | Older process returned 404 on both paths. Restart Vite for the new configuration. |
| Browser layout, keyboard and live Atlas sign-in | Manual checks below | NOT RUN, reserved for the user |

### Manual review

1. Leave the backend running. In the frontend terminal press Ctrl+C, then run `npm run dev` from the root. Open or reload [Sign in](http://127.0.0.1:5173/#/login).
2. Enter your test email and an incorrect password of at least eight characters. Expect a generic error and an empty password field.
3. Use the correct password. Confirm the dashboard shows the account name and **Sign out**. Check the header and keyboard navigation on desktop and mobile. Keep credentials and tokens private.
4. Choose **Sign out**. Expect the sign-in form and confirmation. The logout response should be 204. Refresh and confirm that you stay signed out. Sign in again and verify that a refresh keeps your account visible.
5. Optionally stop the backend while signed in and sign out. Confirm the warning and restart the backend. The previous server session can remain active until it expires.

To roll back, remove the login and logout proxy entries, client functions and session controls, then restart Vite. Retain registration and health. Accounts stay in Atlas.

## Page organization before step 5.5

Under D35, the [page map](README.md#website-pages) lists each existing hash address beside its dedicated React source file. [App.jsx](../frontend/src/App.jsx) selects a screen using [routes.js](../frontend/src/routes.js). Home, Login, Register, Dashboard, Projects, NewProject, Progress and Results each have their own file in `frontend/src/pages/`. NotFound handles missing pages and project IDs. The former Landing, Forms and Run modules have been replaced.

Page navigation uses links that support copying an address and opening a new tab. The home page labels registration **Sign up**. The dashboard shows totals and recent items. My projects owns search, sort, filters and deletion controls. Shared code lives in `components/`. [index.css](../frontend/src/index.css) gives navigation links the same control styling as buttons. The existing page stylesheet, API calls and session rules stay in place. No additional packages or route protection were added.

Frontend lint, formatting, all 42 tests and the offline build passed. Tests check all eight routes, their primary headings, destination links, history navigation, missing projects and distinct dashboard and list controls. In-memory React checks also passed for sign-in, logout, expiry and remounting. Browser layout and keyboard review remain with the user.

To review, open the links in the page map and use Back and Forward. Check the active navigation item and heading. Confirm that Dashboard shows recent projects and My projects includes filters. Progress and results require a supplied project. The file preview still supports navigation without accounts.

## Step 5.5 — Protected workspace routes

Under D36, [App.jsx](../frontend/src/App.jsx) sends signed-out development visitors from workspace routes to sign-in and saves the requested pathname in router state. After successful sign-in, [Login.jsx](../frontend/src/pages/Login.jsx) checks that path against the known routes using [workspacePath](../frontend/src/routes.js). It resumes recognized workspace pages and sends unknown, public or external destinations to the dashboard. D43 restores a valid session before this route check.

The existing one-hour expiry handler returns the user to sign-in with the current protected route. Manual logout still returns to sign-in without carrying the old destination. The file-based offline preview does not use the React route guard. No API calls, packages, backend changes, session persistence or AI work were added.

### Verification

| Check | Expected | Observed |
| --- | --- | --- |
| Protected workspace | Require login when the tab has no valid session | User confirmed route protection, login and logout. See D43 for the refresh correction |
| Validated destinations | Accept known workspace routes and reject external or unknown paths | Passed automated route checks in step 5.6 |
| Session expiry while on a workspace route | Return to login and keep the route for sign-in | Browser check pending |
| Offline preview | Build and render without a session | Build and automated rendering passed in step 5.6 |

To review manually, open `http://127.0.0.1:5173/#/projects` in a signed-out tab. Expect the login page. Sign in with your test account and expect My Projects. Refresh and confirm you stay on My Projects. Sign out, revisit the protected address and confirm you return to login. Open the [built offline preview](../frontend/dist/index.html) and confirm it remains available without login.

## Step 5.6 — Dashboard and My projects

Under D37, the development version of [App.jsx](../frontend/src/App.jsx) loads the signed-in user's project summaries when entering Dashboard or My projects. The [API client](../frontend/src/api.js) sends the current in-memory bearer token to GET `/api/projects` via the [Vite proxy](../frontend/vite.config.js). Express derives the owner from the session. The browser supplies no owner ID. The proxy forwards only the token and allowed pagination parameters, then returns the [summary fields](api-contract.md).

The client follows each cursor before showing totals or enabling results. Dashboard shows up to five newest projects. My projects searches, filters and sorts the complete list. Drafts count toward the total, active stages appear as Running and successful projects appear as Completed. Live rows show the creation date and have no detail or deletion actions.

The list shows a loading message, an empty state for a successful empty response, or **Try again** on failure. Failed pages never produce partial totals. A 401 clears the session and returns to login with the requested path. Navigating away or signing out cancels pending loads. The offline preview makes no project requests.

### Verification

| Check | Observed |
| --- | --- |
| Frontend | 49 tests passed, lint and formatting passed |
| Backend | 19 tests passed, including pagination and ownership |
| In-memory client, proxy and Express | Passed empty account, 21 projects over two pages, newest first, separate account isolation, failure, retry and one-hour expiry |
| Offline build | Passed. The generated script contains no health, auth or project API paths |
| Local Vite | Health returned 200. The existing process returned 404 on the new route. Fresh Vite middleware returned 401 without a token as expected |
| Live lists with Atlas | User confirmed **No projects yet**. Populated lists and live recovery remain unverified |

### Browser review

1. Leave the running backend open. In the existing frontend terminal press Ctrl+C once, run `npm run dev` from the project root and wait for Vite.
2. Open [Dashboard](http://127.0.0.1:5173/#/dashboard) and sign in. Expect your own totals and recent projects. An empty account should show zero counts and **No projects yet**.
3. Choose **View all** to open [My projects](http://127.0.0.1:5173/#/projects). Check that GET `/api/projects` returns 200 in the Network tab. If records exist, try a name search, a status filter and oldest first. Keep tokens out of screenshots.
4. To check recovery, stop the backend while signed in and switch lists. Expect **Try again**. Restart the backend with `npm --prefix backend run dev` from the root, wait for readiness and retry without refreshing.

### Remaining connections and acceptance

- [x] Step 5.1 starts the API locally, verifies HTTP behavior and releases the port.
- [ ] Review the two responses in Postman.
- [x] Step 5.2 connects the development workspace to health only and preserves the offline build.
- [ ] Review the workspace and file preview in the browser.
- [x] Step 5.3 implements registration and verifies the flow in memory.
- [x] The user verified live registration, account persistence and a hashed password in Atlas.
- [x] Steps 5.4a and 5.4b implement sign-in, logout and in-memory expiry handling.
- [x] The user verified login to Dashboard and logout, then requested that refresh preserve sign-in.
- [x] The user confirmed the D43 refresh fix.
- [x] Step 5.5 implements development route protection and validates post-login destinations.
- [x] Step 5.6 connects the read-only lists and verifies ownership, pagination and failure handling in memory.
- [x] The user confirmed the empty state.
- [ ] Review both live lists with a saved draft.
- [x] Step 5.7 connects creation, details, editing and confirmed deletion and verifies the operations in memory.
- [ ] Verify project operations against Atlas in the browser. Job submission, status polling and downloads remain separate decisions. No real AI connection is planned here.
- [x] Step 5.8 verifies integrated flows, loading states, expired sessions, unauthorized requests and API failures in memory.

## Step 5.7 — Project operations

**IMPLEMENTED · LIVE REVIEW PENDING** · D38 approves the step. D39–D42 record approval for all four connections.

The shared form in [NewProject.jsx](../frontend/src/pages/NewProject.jsx) accepts an existing project's fields for editing, disables repeated submissions and keeps the user's text when a save fails. [Project.jsx](../frontend/src/pages/Project.jsx) provides loading, unavailable, retry, detail and editing states. [Projects.jsx](../frontend/src/pages/Projects.jsx) includes a named deletion confirmation with cancel, pending and error states. [App.css](../frontend/src/App.css) keeps the responsive styles together. No dependencies, database changes or job requests were added.

### Implemented connections

Each request goes from React at `http://127.0.0.1:5173` through the [Vite proxy](../frontend/vite.config.js) to the same path on Express at `http://127.0.0.1:5000`. Express checks ownership using the bearer session and stores changes in Atlas. The [client](../frontend/src/api.js) keeps the token in memory, omits cookies and rejects redirects. CORS stays disabled. The proxy drops private fields and upstream error bodies.

[App.jsx](../frontend/src/App.jsx) opens the protected [detail route](../frontend/src/routes.js) after creation. Dashboard and My projects open the same page from the [project table](../frontend/src/components/ProjectTable.jsx). My projects stays active in the [sidebar](../frontend/src/components/Workspace.jsx) while viewing details. Successful edits use the revision returned by the server. A stale edit leaves the form text available to copy before reloading. Only a confirmed 204 removes a row. No request starts generation.

| Decision | Operation | Data and expected outcome |
| --- | --- | --- |
| D39 | POST `/api/projects` | Send name, platform and requirements. Expect 201 with the saved draft. Check the list before repeating an unconfirmed save. |
| D40 | GET `/api/projects/:id` | Open `#/projects/:id` and return the owner's project details, requirements and revision. Expect 404 for missing or inaccessible records. |
| D41 | PATCH `/api/projects/:id` | Send editable fields with the revision. Expect 200 with the updated project or 409 if the revision changed. |
| D42 | DELETE `/api/projects/:id` | Send only the ID in the path after confirmation. Expect 204 for permanent deletion of the project, jobs, files and logs, or 409 during active work. |

Revert the new handlers, routes and proxy entries to restore the read-only lists. Reverting code cannot undo saved changes or recover deleted records.

### Checks

| Command or review | Expected | Observed |
| --- | --- | --- |
| Frontend `npm test -- --test-reporter=spec` | Render forms, detail states and confirmation, check allowed methods, request fields and response handling | PASS, 56 tests including [React checks](../frontend/test/react.test.js), [list tests](../frontend/test/project-list.test.js) and [project operations](../frontend/test/project-operations.test.js) |
| Backend `npm test -- --test-reporter=spec` | Check ownership, valid changes, stale revisions and deletion in memory | PASS, 19 tests |
| Frontend `npm run lint`, `npm run format:check`, `npm run build` | No lint or formatting issues and a working offline build | PASS |
| In-memory Node check with the frontend client, Vite proxy and Express | Create, read, edit and delete a draft, check ownership, stale revision, offline failure and expiry | PASS. A second account could neither see nor change the draft. An offline delete left it intact. All four operations returned expiry after one hour |
| Local Vite configuration | Reject unauthenticated detail requests with 401 | Fresh middleware passed. Existing frontend returned 404 and needs one restart |
| Desktop, tablet, mobile, keyboard and live Atlas review | Verify editing, cancel, persistence and confirmed deletion of a disposable test project | NOT RUN, browser review stays with the user. No screenshots or live writes |

### Browser review for step 5.7

1. Leave the backend running. In the existing frontend terminal press Ctrl+C once and run `npm run dev` from the project root. Reload the page. If the backend is stopped, start it in a separate terminal with `npm --prefix backend run dev`.
2. Open [New project](http://127.0.0.1:5173/#/new), sign in and create a disposable draft. Expect a 201 response and a detail page showing Draft, your platform and description.
3. Use **Edit project** to change the name or description. Choose **Save changes** and expect a 200 response. Check the updated row in [My projects](http://127.0.0.1:5173/#/projects) and [Dashboard](http://127.0.0.1:5173/#/dashboard). Open the project from either page.
4. Refresh the detail page and verify that the account, project and saved edits remain visible. To check stale edits, open the same project in two signed-in tabs, save changes in one and try to save older edits in the other. Expect a conflict and an option to load the latest version.
5. In My projects choose the trash icon on the disposable draft. Cancel first and check the row remains. Confirm deletion only for the disposable draft. Expect 204, removal from both lists and an unavailable page at the old link.

### D43 — Keep the current tab signed in on refresh

The user confirmed saved data was available after signing in again. Reloading discarded the React session and triggered the route guard. The development app now restores the public identity, token and original expiry from `sessionStorage` before rendering protected routes. It stores no passwords, projects or unsaved inputs. Same-origin scripts can read the token, so this is limited to the local development app. If storage is blocked, the fallback lasts until reload.

Sign-out clears the stored session before sending the logout request. Expiry and protected 401 responses also clear it. Express continues to authorize requests. No new API calls, packages, database changes or browser permissions are required.

Frontend tests passed (59), including [React remount checks](../frontend/test/react.test.js) with a controlled clock, invalid and blocked storage, sign-out cleanup and offline isolation. Lint, formatting and the offline build passed. The built script contained no session storage access or live API paths. Browser review remains with the user.

## Step 5.8 — Integrated testing and error handling

**READY FOR REVIEW** · D44 covers verification of the approved authentication and project connections. The user reported that the refresh fix worked. The checks below used synthetic accounts in memory. No Chrome session, Atlas records, credentials, listening ports or generated applications were used by the integration suite.

The [root script](../package.json) runs the [integration tests](../backend/checks/integration.js) with `npm run test:integration`. Run it from the AutoCode root with both packages installed. Only the network boundary is simulated. Each scenario runs the frontend client, Vite proxy, Express JSON parser, routing, authentication and a fresh memory store.

| Scenario | Observed |
| --- | --- |
| Registration through returning to a saved draft | Invalid input, duplicate accounts and incorrect passwords were rejected. Creation, revision checking, logout, sign-in, persistence and deletion passed. |
| Account isolation | The second account saw an empty list. Attempts to read, edit or delete the first account’s draft returned the missing-project result. The owner could still open it. |
| One-hour deadline | A read passed one millisecond before expiry. All project operations and logout rejected the expired token at the deadline. |
| Lost save response and outage | One draft existed after the response was lost. Offline reads failed, deletion was unconfirmed and sign-out reported that revocation was unconfirmed. Recovery restored the saved list. |
| Lost registration response | A single registration followed by sign-in succeeded without a duplicate submission. |
| Pagination and cancellation | All 21 summaries arrived newest first over two requests. A cancelled load sent no further requests. |

### Findings and corrections

The first run passed one of five scenarios. Four failed when the [client](../frontend/src/api.js) tried to use a cancellation signal that the caller omitted. React normally supplies one. List reads now accept either calling pattern. Health checks use the same request helper and retain the five-second timeout. The [account form](../frontend/src/components/AccountForm.jsx) advises signing in before repeating an unconfirmed registration. A sixth scenario covers this recovery path.

| Checks | Expected | Result |
| --- | --- | --- |
| `npm run test:integration` | Six complete scenarios | PASS, 6 of 6 |
| `npm --prefix frontend test` and `npm --prefix backend test` | All existing regression tests pass | PASS, 59 frontend and 20 backend |
| `npm run lint` and `npm run format:check` in each package | No errors or formatting changes required | PASS |
| `npm --prefix frontend run build` and inspection of built script | No development endpoint paths or session storage in the offline preview | PASS |
| Additional one-time Node check using React handlers and a simulated document | Validate input, resume a protected route, keep changes after a failed save, reject a stale edit, reload, handle loading and navigation, retry, cancel and confirm deletion, expire, sign in again and sign out offline | PASS. This check ran separately from the six saved scenarios. |
| Real browser layout, keyboard, Postman and live Atlas tests in this step | Manual review | NOT RUN by the assistant. No live services were stopped. |

### Review and remaining scope

To review recovery manually, use a disposable draft. Edit it in two separately signed-in tabs. Save in one, then save the older version in the other. Check that the second form keeps your text and offers **Load latest version**. Copy any edits you want to keep before reloading. To check an outage, stop the backend from its terminal, switch to My projects and expect **Try again**. Restart the backend from the root with `npm --prefix backend run dev` and retry without refreshing.

Phase 05 remains open for the job submission and progress review. Propose each connection separately and agree on how jobs will progress before enabling them. A draft stays a draft until a generation workflow is available. Downloads, generated-code execution and AI integration remain outside this step.
