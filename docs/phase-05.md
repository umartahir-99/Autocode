# Phase 05 — Frontend and backend integration

**PARTIAL** · 2026-12-15 · [Decisions D30–D35](decisions.md) · [Progress](progress.md)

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

- **5.4a** sends email and password to `/api/auth/login`. On success the [client](../frontend/src/api.js) accepts the public identity and bearer token. [App.jsx](../frontend/src/App.jsx) holds the session in React memory. It starts a one-hour deadline at submission and rechecks on focus and visibility changes. A refresh forgets the local session. It does not revoke the server token.
- **5.4b** sends the current bearer token to `/api/auth/logout` with no body. A 204 confirms revocation. A 401 means the session is no longer valid. The app also signs out locally on a network error and warns that the server session may remain active.

[The shared account form](../frontend/src/components/AccountForm.jsx) handles pending requests, invalid credentials and connection errors. Registration now offers a sign-in button after confirmation. A successful sign-in opens the dashboard. The workspace header shows the account name and **Sign out**. The [home page](../frontend/src/pages/Home.jsx) offers a signed-in user a dashboard shortcut. Workspace routes remain public for now. No protected API calls or automatic session restoration were added.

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
4. Choose **Sign out**. Expect the sign-in form and confirmation. The logout response should be 204. Sign in again, refresh and confirm that the header returns to **Sign in**.
5. Optionally stop the backend while signed in and sign out. Confirm the warning and restart the backend. The previous server session can remain active until it expires.

To roll back, remove the login and logout proxy entries, client functions and session controls, then restart Vite. Retain registration and health. Accounts stay in Atlas.

## Page organization before step 5.5

Under D35, the [page map](README.md#website-pages) lists each existing hash address beside its dedicated React source file. [App.jsx](../frontend/src/App.jsx) selects a screen using [routes.js](../frontend/src/routes.js). Home, Login, Register, Dashboard, Projects, NewProject, Progress and Results each have their own file in `frontend/src/pages/`. NotFound handles missing pages and project IDs. The former Landing, Forms and Run modules have been replaced.

Page navigation uses links that support copying an address and opening a new tab. The home page labels registration **Sign up**. The dashboard shows totals and recent items. My projects owns search, sort, filters and deletion controls. Shared code lives in `components/`. [index.css](../frontend/src/index.css) gives navigation links the same control styling as buttons. The existing page stylesheet, API calls and session rules stay in place. No additional packages or route protection were added.

Frontend lint, formatting, all 42 tests and the offline build passed. Tests check all eight routes, their primary headings, destination links, history navigation, missing projects and distinct dashboard and list controls. In-memory React checks also passed for sign-in, logout, expiry and remounting. Browser layout and keyboard review remain with the user.

To review, open the links in the page map and use Back and Forward. Check the active navigation item and heading. Confirm that Dashboard shows recent projects and My projects includes filters. Progress and results require a supplied project. The file preview still supports navigation without accounts.

## Acceptance checklist and remaining connections

- [x] Step 5.1 starts the API locally, verifies HTTP behavior and releases the port.
- [ ] Review the two responses in Postman.
- [x] Step 5.2 connects the development workspace to health only and preserves the offline build.
- [ ] Review the workspace and file preview in the browser.
- [x] Step 5.3 implements registration and verifies the flow in memory.
- [x] The user verified live registration, account persistence and a hashed password in Atlas.
- [x] Steps 5.4a and 5.4b implement sign-in, logout and in-memory expiry handling.
- [ ] Review sign-in and logout against Atlas after restarting the frontend.
- [ ] Step 5.5 covers protected workspace routes.
- [ ] Steps 5.6–5.7 cover the dashboard and project list, create, read, update and delete operations. Job submission, status polling and downloads each require separate approval. No real AI connection is planned here.
- [ ] Step 5.8 verifies integrated flows, loading states, expired sessions, unauthorized requests and API failures. Keep offline checks available without adding demo content.

## Proposed step 5.5 — Protected workspace routes

In development, require an active local session for the dashboard, new project, project list, progress and result screens. Return signed-out visitors to sign-in, then resume only a recognized internal destination. Keep the file preview available offline. This step would change the React router logic in App.jsx, related links, tests and docs. No new packages, network calls or session persistence are proposed. Test direct links, expiry, logout, refresh, Back and Forward and the offline preview. Removing the route checks would restore open development navigation.

**Awaiting user review and step 5.5 approval.**
