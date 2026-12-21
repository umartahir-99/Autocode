# Decision log

Approvals apply only to the stated scope.

## Phase 00 · 2026-12-12

| ID | Proposal or requirement | Status and evidence | Scope or next decision |
| --- | --- | --- | --- |
| D01 | Discovery, architecture, design record, contracts, offline fixtures and verification | Approved by the user's “i approve” in response to the Phase 00 proposal | Documentation and offline examples only. Review of the resulting drafts remains pending. |
| D02 | React web platform, Node.js, Express, MongoDB, REST and partner Python/PyTorch model | Required by Plan.md §§1–3 | Track A owns training and inference. No substitute model. No installations authorized. |
| D03 | React Native for generated mobile apps | Selected in Plan.md §§1 and 5, confirmed by design.md | Preserve mobile in the contract discussion now. Toolchain selection and execution await Phase 12. No separate SRS or legacy Kotlin requirement found. Escalate any future discrepancy to the supervisor. |
| D04 | Use the supplied light theme, Inter and green palette | Specified in design.md | Recorded in the [design system](design-system.md). Dark mode, remote assets and additional screens remain outside the approved work. |
| D05 | First generated app is a per-user task manager with registration, login and task CRUD | Proposed for review | Confirm acceptance of the [architecture](architecture.md) and scope with the user. This example does not limit the final product. |
| D06 | Train toward a specification and use deterministic templates | Unresolved pending Track A and supervisor | Review the [handoff](inference.md). If the model emits code, define a separate file manifest and validation strategy before implementation. |
| D07 | Version 0.1-draft and example limits | Proposed, no partner agreement recorded | Agree on target, fields, error handling, mobile representation and examples before freezing v1. |
| D08 | Single private repository, Vite, React Router, Tailwind, test tools and version pins | Proposed only | Review [workflow](git-workflow.md) and choose packages separately. No Git initialization, dependency changes or downloads. |
| D09 | Hosting, database location, session mechanism, worker isolation and mobile toolchain | Open | No service, route binding, transport, endpoint, credential access or deployment approved. |
| D10 | Phase 01 foundations | Awaiting Phase 00 review and separate approval | No implementation authorized by D01. |

The supplied files are now named [Plan.md](Plan.md) and [design.md](design.md). The longer filename in the brief refers to the v1.1 plan with the React Native selection. The originals remain unchanged.

## Phase 01 · 2026-12-12

| ID | Proposal or requirement | Status and evidence | Scope or next decision |
| --- | --- | --- | --- |
| D11 | Start independent foundations | User instructed “startphase 1” following the Phase 01 proposal. Supersedes D10. | Proceed with independent offline work. No partner agreement or final architecture acceptance inferred. |
| D12 | Separate `frontend/`, `backend/` and `AI/` folders | Explicit user request in the same message | Replaces the suggested folder names. Leave AI empty for Track A. Keep shared contracts and docs at the root. |
| D13 | Install pinned packages from the local npm cache with install scripts disabled | Approved on 2026-12-12 by the user's reply to the Phase 01 dependency proposal | Local cache only, install scripts disabled. Versions in the Phase 01 report. No route, listener, downloads, remote assets, Git initialization or service authorized. |
| D14 | Resolve the existing Vite dependency offline | Implementation detail within D13 | Pin Rolldown 1.2.12 within Vite's supported range because 1.2.13 required a missing cached type package. No direct version changes. |
| D15 | Review Phase 01 and authorize Phase 02 | Awaiting user review | See [Phase 01 evidence](phase-01.md). No Phase 02 work or connections authorized. |

## Workspace maintenance · 2026-12-12

The user requested a single folder for all project Markdown and separate frontend and backend files. The [documentation index](README.md) lists the current paths. Reports now live directly in `docs/` as `phase-NN.md`. The two original briefs retain their original text. Dependencies, the installed design skill and Track A files stay in place. This housekeeping request does not authorize another phase or any connection.

## Phase 02 · 2026-12-12

| ID | Scope | Decision |
| --- | --- | --- |
| D16 | Offline React screens, local demo flows and frontend tests | User instructed “start the phase” following the [Phase 02 proposal](phase-01.md). No backend, inference or database work. |
| D17 | React Router dependency, URL bindings and temporary preview listener | Router installation and bindings 1–8 await approval. The temporary listener was unnecessary and has not been started. |
| D18 | Offline verification and interface review | Local state and file-based browser checks completed. See [Phase 02](phase-02.md). UI approval remains pending. |
| D19 | Phase 02 frontend development command, 2026-12-12 | The reported missing script was in the frontend manifest. Use the existing Vite build watcher offline. HTTP and hot updates were proposed separately. See D20. |
| D20 | Phase 02 local development server, 2026-12-12 | User replied “approve local host” to the HTTP proposal. Browser GETs to Vite at http://127.0.0.1:5173 only. Other local processes can read frontend assets without authentication. CORS, WebSocket and hot updates disabled. No backend proxy. Stop the server with Ctrl+C and use the offline watch command to return to file-based development. |
| D21 | Phase 02 form revisions, 2026-12-14 | User requested three project inputs and clearer account forms. Removed guest access from those forms and kept a short demo warning. New projects use the existing successful task example. Failure and retry remain available in Field notes. The user reserved browser verification for manual review. |
| D22 | Required interactive previews, 2026-12-14 | The user approved making web and mobile preview mandatory alongside code. Phase 02 uses local examples. Phase 08 prepares isolation, Phase 10 delivers live web preview, Phase 11 validates model-driven web previews and Phase 12 delivers interactive React Native preview. No execution, new connection, provider or dependency was authorized by this decision. |
| D23 | Phase 02 stylesheet consolidation, 2026-12-14 | User requested shared styles in index.css and fewer stylesheets. Consolidated four source stylesheets into index.css and App.css. Existing React, React DOM and Vite installation verified offline. Browser review remains with the user. |
| D24 | Phase 02 navigation, 2026-12-14 | Confirmed missing, running and failed project states with offline tests. The cached React Router package and eight hash bindings in the [Phase 02 proposal](phase-02.md) still await an explicit decision. No navigation package installed or URL connected. |
| D25 | Phase 02 router and hash links, 2026-12-14 | The user replied “Approve” to the request for React Router and all eight routes, then asked for a terminal install. This supersedes the pending router decisions in D17 and D24. Installed react-router-dom 7.18.4 from the npm cache. Approved and implemented the eight [Phase 02 hash bindings](phase-02.md) for home, sign-in, sign-up, dashboard, projects, new project, progress and results. Only the requested screen and demo ID appear in generated fragments. No new network endpoint, backend, browser automation or service. |
| D26 | Remove user-facing demo data, 2026-12-14 | The user accepted the cleanup recommendation and requested sequential integration testing. This supersedes D16, D21 and D22 for visible fixtures and simulated actions. Keep test fixtures isolated from the running app. Retain all eight routes and the results UI. Keep authentication, creation, generation and preview execution unavailable until their respective services are connected and verified. The final live preview requirement stands. No Phase 03 work authorized. |

## Phase 03 · 2026-12-14

| ID | Scope | Decision |
| --- | --- | --- |
| D27 | Phase 03 offline backend API, 2026-12-14 | User explicitly approved the Phase 03 proposal. Implemented in-memory auth, project CRUD, ownership checks and job state transitions. No MongoDB, frontend wiring, AI endpoint or external connection is included. |
| D28 | Phase 03 offline verification and corrections | Within D27, restricted job transitions to the internal adapter, completed retries, scoped logs and manifests, and replaced earlier temporary loopback tests with stream-based tests. Salted scrypt and one-hour bearer tokens are offline test choices only. User review, production authentication and live connections remain separate decisions. |

## Phase 04 · 2026-12-15

| ID | Scope | Decision |
| --- | --- | --- |
| D29 | Phase 04, Mongoose 9.13.5 installation and Atlas access | The user replied “approve” to all three actions. Backend-only Atlas connection via MONGODB_URI in the ignored backend environment file. Development uses autocode_dev. Synthetic data and scoped cleanup use autocode_test. No frontend wiring, browser access, HTTP listener or Phase 05 approval. |

## Phase 05 · 2026-12-15

| ID | Scope | Decision |
| --- | --- | --- |
| D30 | Step 5.1 local backend | The user requested “start phase 5” after the proposal for the Express listener on 127.0.0.1 port 5000. Use the existing Atlas development connection, enable backend startup and graceful shutdown, and provide Postman checks. The frontend stays separate. The user controls browser and Postman review. |
| D31 | Step 5.2 workspace health check | The user wrote “i approve 5.2”. In development, React may request GET /api/health on 127.0.0.1 port 5173. Vite forwards only that GET to 127.0.0.1 port 5000. No cookies, authorization, body, CORS changes or additional packages. Keep offline builds independent. Other routes and browser operation remain outside this approval. |
| D32 | Step 5.3 development registration | The user replied “i approve” to registration as proposed in the Phase 05 report. Allow POST /api/auth/register from 127.0.0.1 port 5173 through Vite to port 5000 with name, email and password. Discard the session token at Vite. Keep CORS disabled, omit cookies and authorization and leave the offline form disabled. Use in-memory tests. The user controls browser checks and live test account creation. |
| D33 | Step 5.4a development sign-in | The user replied “i approve” when asked about both 5.4a and 5.4b. Allow POST /api/auth/login from 127.0.0.1 port 5173 via Vite to port 5000 with email and password. Return public identity and a one-hour token. Use React memory only and clear on refresh or expiry. No cookies, CORS changes, session restoration or route protection. |
| D34 | Step 5.4b development logout | The same approval covers POST /api/auth/logout via that proxy with the current bearer token and no body. Clear local state even if the server cannot confirm revocation, and warn on failure. Browser and Atlas account checks remain with the user. |
| D35 | Page organization before step 5.5 | The user requested separate pages for users and developers. Split the eight existing screens and the unavailable state into named React modules. Keep the existing hash addresses, shared CSS, offline behavior and connection approvals. Step 5.5 remains pending. |
| D36 | Step 5.5 protected workspace routes | The user wrote “start 5.5”. In development, workspace routes require the current React memory session. Signed-out visits go to sign-in with their requested recognized workspace path. Successful sign-in resumes that path. Unrecognized and external paths fall back to the dashboard. Session expiry retains the current route for sign-in. No API, proxy, database, CORS, dependency or session persistence changes. |
| D37 | Step 5.6 read-only project lists | The user approved the proposed authenticated GET /api/projects for Dashboard and My projects. Use the existing Vite proxy and in-memory bearer session. Express scopes each page to the signed-in owner. Keep browser verification with the user. Project details, writes and jobs remain separate decisions. |

## Phase 05 · 2026-12-16

| ID | Proposal | Status and evidence |
| --- | --- | --- |
| D38 | Step 5.7 project operations | The user reported “No projects yet” and approved 5.7. Prepare the form, details, editing, deletion confirmation and tests. The four individual connection decisions below follow Plan.md section 2. |
| D39 | POST /api/projects | Approved. The user replied “approve” to the four listed Step 5.7 connections, D39–D42. Send the name, platform and description to create a persistent draft. |
| D40 | GET /api/projects/:id | Approved with D39. Load one owned project from the protected detail page. |
| D41 | PATCH /api/projects/:id | Approved with D39. Submit editable fields and the expected revision. |
| D42 | DELETE /api/projects/:id | Approved with D39. Permanently remove the owned project and associated records only after confirmation. No live test deletion was performed. |
| D43 | Preserve sign-in on refresh | The user asked to stay signed in after refreshing. This supersedes the refresh behavior in D33 and D36. Restore the public identity, bearer token and original expiry from development tab storage. Clear on logout, expiry or a protected 401. Keep the one-hour limit, existing API transport and offline preview unchanged. |
| D44 | Step 5.8 integrated testing and error handling | The user wrote “initiate” after the Step 5.8 proposal. Verify authentication, project operations, account isolation, expiry, validation and outage recovery using the existing interfaces and isolated test data. Correct client errors without changing endpoints, authorization or transport. No new service, dependency, AI, job or download connection. |

## Phase 06 · 2026-12-16

| ID | Proposal | Status and evidence |
| --- | --- | --- |
| D45 | Offline mock AI and specification validation | The user requested “initiate phase 6” after reviewing the mock and validation agenda. Use the existing 0.1-draft examples, explicit mock selection, bounded timeout, sanitized errors and offline contract and UI tests. [Evidence](phase-06.md). D06 and D07 remain open. No partner agreement, live job transport, new dependency, endpoint, generated code execution or Phase 07 work is implied. |

## Phase 07 · 2026-12-16

| ID | Proposal | Status and evidence |
| --- | --- | --- |
| D46 | Offline MERN task manager generation | The user requested “now start phase 7” after the [Phase 06 proposal](phase-06.md). Proceed with the draft web profile and the platform's existing package versions. Generate an unvalidated local sample and run static and filesystem checks. [Report](phase-07.md). Template review and D06–D07 remain open. No installations, service configuration, real inference, live job transport or execution of generated code. |

## Phase 08 · 2026-12-16

| ID | Proposal | Status and evidence |
| --- | --- | --- |
| D47 | Disposable generated-code runtime | User approved the Phase 08 isolation scope. The worker uses a non-root disposable runtime, disabled network, no host credentials or Docker socket, bounded resources and allowlisted build/test commands. Docker is unavailable on this machine, so execution remains blocked. See [phase-08.md](phase-08.md). |
| D48 | Phase 08 continuation, 2026-12-17 | The user reported a successful Docker smoke test and a mock, unvalidated sample, then requested continuation. Docker 29.7.2 and the 13-file snapshot were verified. D47 still applies. Separate requests for Docker Hub image downloads, locked npm package downloads and container-only MongoDB are pending. No downloads, database connections or generated execution took place. See the [updated report](phase-08.md). |
