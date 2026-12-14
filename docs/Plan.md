# AutoCode --- Track B: MERN & Autonomous Generation

**Master implementation plan for Codex \| Version 1.1**

Updated 2026-12-14 under [D22](decisions.md). Interactive previews alongside source code are required for generated web and mobile applications. Track B owns preview delivery. Each connection and execution environment still needs its own approval.

## 1. Mission and scope

Build the AutoCode platform that accepts natural-language requirements, obtains a structured application specification from a custom Transformer, generates application files, builds and tests them, corrects supported errors, lets the user interact with the application alongside its source files, and exports the result. Track A (partner) owns dataset preparation, tokenizer, Transformer training from scratch in Python/PyTorch, evaluation and inference. Track B owns the React platform, Express/Node orchestration, MongoDB persistence, generation, validation, repair and integration. Do not train or replace the partner's model or use an external LLM as a substitute.

The approved FYP stack is React, Node.js, Express, MongoDB, REST and Python/PyTorch. Mobile generation is required and **React Native is the selected mobile implementation technology**. Kotlin native application generation is outside Track B scope unless the user explicitly approves a future change. Align the dataset and Track A output contract with React Native examples; any conflicting legacy Kotlin documentation should be flagged for supervisor alignment, not silently implemented. Specification-driven template generation is a proposed approach pending supervisor confirmation; direct model-generated code may require a different adapter. Do not silently narrow final scope.

## 2. Binding operating instructions for Codex

Treat this file as the implementation contract. At the start of every session, read this plan, `AGENTS.md` if present, the latest phase report, and inspect the repository and git status. Never assume a previous phase passed. Preserve existing user changes. If instructions conflict, stop and ask.

### Approval protocol (mandatory)

-   Begin by presenting a phase proposal: objective, files to create/change, dependencies, commands, risks, acceptance tests and any decisions needed. Wait for explicit approval before executing the phase.
-   Work only within the approved phase. Stop at its boundary even if the next task is obvious. Approval for a phase does not imply approval for an integration.
-   **Before creating or changing ANY frontend/backend connection, API base URL, route binding, proxy, CORS rule, fetch/Axios call, authentication transport, SSE connection, database URI/connection, AI endpoint, external link/service, network exposure or deployment configuration, stop and ask for explicit approval of that exact connection.** This includes localhost, development and production links, and changes to previously approved connections. Do not install or configure a connection silently. Purely descriptive contract proposals and offline fixtures are allowed within an approved phase; actual wiring is not.
-   Ask with: purpose; source and destination; proposed URL/port or configuration key (never request secrets in chat); method and payload; authentication/CORS; files affected; data exposed; verification and rollback. Wait for an unambiguous approval. If multiple connections are proposed, identify each separately and obtain approval for each. If declined, use offline mocks or mark blocked.
-   Obtain approval before new dependencies, stack or architecture changes, schema migrations, destructive commands, remote pushes, external downloads/services, running generated code, or accessing credentials. Never commit secrets or large datasets/checkpoints. Do not bypass sandbox or approval controls.
-   Record decisions in `docs/decisions.md` with date, phase, proposal, approval status and scope. Do not fabricate approvals. A report or an unanswered proposal is not approval.
-   Do not claim success without executing relevant tests. If unavailable, record NOT RUN and why. A failed acceptance criterion means BLOCKED or PARTIAL, not COMPLETE.
-   At phase end, write `docs/phase-reports/phase-NN.md`, update `docs/progress.md`, present the report to the user and STOP. Ask for approval of the next phase; do not execute it.

### Phase report template

``` markdown
# Phase NN — Name
Status: COMPLETE | PARTIAL | BLOCKED
Objective:
Approved scope and approval references:
Implemented changes:
Files added / modified / removed:
Commands executed and outcomes:
Tests (command, expected, actual, PASS/FAIL/NOT RUN):
Acceptance criteria checklist:
Screenshots or evidence paths (if applicable):
Connections proposed / approved / implemented (no secrets):
Known issues, limitations and security concerns:
Decisions and deviations:
How the user can reproduce the result:
Next phase proposal (scope, dependencies, tests, approvals needed):
STOP — Awaiting user approval.
```

## 3. Proposed architecture and boundaries

React UI → Express REST API → job orchestration → AI adapter → validated specification → deterministic code generator → isolated build/test/repair worker → artifact export. MongoDB stores platform metadata; generated apps use separate databases. The UI must never call the model or database directly. Long-running work must be asynchronous. Start with offline fixtures and a mock AI adapter; later switch to the partner's inference service through the same interface. Keep generated projects isolated from platform source.

Proposed tools (approval required): React/Vite, JavaScript, React Router, Tailwind or plain CSS, Express, Mongoose, Zod or Ajv, Vitest, Supertest, Playwright, Docker, ZIP library. Prefer minimal dependencies; decide versions at setup and commit lockfiles. Authentication proposal: bcrypt password hashing and secure HttpOnly cookie-based session/JWT with appropriate CSRF protection. No final selection until approved.

``` text
AutoCode/
  client/src/{components,layouts,pages,hooks,services,fixtures,routes}/
  server/src/{config,controllers,models,routes,middleware,validators,jobs,services}/
  server/src/services/{ai,generator,builder,tester,corrector,export}/
  server/templates/
  ai/                         # partner-owned; do not edit without approval
  shared/{schemas,contracts,examples}/
  tests/{contract,integration,e2e}/
  workspace/generated/        # ignored; isolated per job
  docs/{phase-reports,decisions.md,progress.md}/
  README.md
  AGENTS.md
  .env.example
  .gitignore
```

Use one private repository if approved; feature branches per phase, review shared contracts jointly, merge via PR. Do not push or merge without permission. Track B must not modify Track A files. Keep environment-specific URLs in configuration, never hardcode them in components.

## 4. Shared contracts (proposals only)

Agree with partner and supervisor before freezing version 1. The training target and runtime envelope are distinct. Store JSON Schema and valid/invalid examples in `shared/`. Validate at runtime; reject unsupported features rather than silently dropping them.

Proposed inference request: `POST /v1/inference/specification` with `{schema_version, requirements, platform, stack}`. Response: `{schema_version, status, specification, warnings}` or structured error `{code,message,request_id}`. No endpoint is authorized by this document.

Specification fields: application_type, platform, features, ui_components (pages, forms, bindings), database_schemas (entities, fields, types, constraints, relationships), api_specifications (method, path, inputs, outputs, authorization), authentication, validation_rules, test_expectations. Use controlled identifiers and allowlisted types. Establish required fields, maximum lengths, supported feature combinations and version compatibility. Keep source-code examples in the dataset as required even if the initial model target is a specification. If model outputs code instead, agree a file-manifest contract and adapt generation/validation accordingly.

Proposed platform endpoints (design only):

  ---------------------------------------------------------------------------------------
  Method                  Path                         Purpose
  ----------------------- ---------------------------- ----------------------------------
  GET                     /api/health                  Health check

  POST                    /api/auth/register           Register

  POST                    /api/auth/login              Authenticate

  POST                    /api/auth/logout             End session

  GET                     /api/auth/me                 Current user

  POST, GET               /api/projects                Create/list owned projects

  GET, PATCH, DELETE      /api/projects/:id            Read/update/delete owned project

  POST                    /api/projects/:id/generate   Start job; return 202 and job ID

  GET                     /api/jobs/:id                Status and results

  GET                     /api/jobs/:id/events         Optional SSE progress

  POST                    /api/jobs/:id/retry          Explicit retry

  GET                     /api/projects/:id/files      Safe file manifest

  GET                     /api/projects/:id/download   Authorized ZIP export
  ---------------------------------------------------------------------------------------

Use consistent error envelopes, request IDs, validation, ownership checks and pagination. Define idempotency for generation requests. Polling is the initial progress transport proposal; SSE is optional after approval.

MongoDB collections: Users (email unique, password hash, timestamps); Projects (ownerId, name, requirements, platform, specification/version, timestamps); GenerationJobs (projectId, status, stage, attempts, timestamps, artifact reference, error summary); GeneratedFiles (jobId, safe relative path, size, checksum); ExecutionLogs (jobId, sequence, stage, severity, sanitized message, timestamp). Index ownership and job lookups. Do not store passwords in plaintext, secrets in logs, or arbitrary large source blobs in project documents.

Job states: queued → analyzing → generating → building → testing → correcting → building/testing → succeeded or failed; cancelled is terminal if cancellation is implemented. Define legal transitions, timeout, retry count and recovery on restart. Never report success solely because files exist.

## 5. Sequential implementation phases

All phases require the operating protocol above. Suggested acceptance tests are minimums; add relevant negative tests. Do not implement later-phase features prematurely.

### Phase 00 --- Discovery and architecture

-   Inspect existing repo, SRS if provided, workflow, tools and operating system; inventory existing code and constraints.
-   Confirm MVP (task management with auth and CRUD), pages, data model, stack, deployment assumptions and ownership split.
-   Draft architecture, API and specification contracts, fixtures, threat model, Git workflow, and phase reports directory. Propose `AGENTS.md` containing the approval protocol.
-   Gate: user approves architecture; partner agrees contract; model output decision recorded or marked unresolved; React Native selection recorded and any legacy Kotlin documentation discrepancy flagged for supervisor alignment. No actual connections or scaffolding yet.
-   Deliverable: architecture and decision records, initial progress report.

### Phase 01 --- Independent project foundations

-   Initialize client and server separately using approved package versions. Configure lint, formatting, tests, environment examples and ignore rules. Add offline React shell and Express health handler tested in-process.
-   No frontend/backend wiring or database connection. No real credentials.
-   Gate: client builds, server unit tests pass, clean install reproducible, no secrets tracked; report commands and local run instructions.

### Phase 02 --- Frontend UX with offline fixtures

-   Build responsive landing, login/register, dashboard, project list, generator form, generation progress, result workspace and error/empty/loading states.
-   Use React Router and local fixture services only. Design reusable components, accessible forms, keyboard navigation, mobile layout, code viewer and file tree (read-only initially).
-   Open completed results on Preview with Code, Logs and Tests tabs. Show interactive offline examples for both web and phone layouts. Keep their state separate from the read-only sample files.
-   Simulate progress, failure and correction using fixtures; clearly label mock results. No network calls, actual authentication or real preview execution.
-   Gate: component tests, route/navigation checks, form validation, responsive screenshots and mock flow pass. Obtain UI approval.

### Phase 03 --- Backend domain and REST API (offline)

-   Implement Express routing, controllers, service interfaces, validation, error middleware, project ownership logic and job state machine using in-memory repositories.
-   Implement authentication logic with approved hashing/session design; use test credentials only. Test unauthorized access, malformed input, duplicate requests and invalid transitions.
-   Define persistence adapters and model schemas without connecting to MongoDB. Test handlers in-process. Do not wire UI.
-   Gate: API tests pass, contract fixtures validate, no unauthorized cross-user access, no live database/network dependency.

### Phase 04 --- MongoDB persistence

-   Propose local or hosted database, URI configuration key, access controls, database names, indexes and test isolation. Obtain specific connection approval before wiring.
-   Implement Mongoose repositories, unique constraints, timestamps, job/log persistence and safe cleanup. Use a dedicated test database; no destructive operations against user data.
-   Gate: persistence and restart tests pass, duplicate email handled, ownership isolation verified, secrets absent from repository. If no database approved, mark blocked and retain offline adapter.

### Phase 05 --- Frontend/backend integration

-   Present connection inventory: base URL, ports, proxy/CORS, auth transport, project routes, job polling, download. Obtain specific approval before each connection.
-   Implement centralized API client, approved auth flow, protected pages, project CRUD, async job status, errors and loading states. Keep fixture mode available.
-   Gate: registration/login/logout, project CRUD, session expiry, unauthorized requests and API failure scenarios pass end-to-end. No real AI connection.

### Phase 06 --- Mock AI and specification validation

-   Agree shared contract with partner; implement mock adapter returning versioned fixtures and deterministic errors. Use offline adapter first; separate HTTP mock requires approval.
-   Validate required fields, allowed identifiers, feature combinations, schema/API consistency and unsupported requests. Implement adapter timeout/error mapping and provider configuration without real endpoint wiring.
-   Gate: valid fixture accepted, malformed/unsupported specs rejected, UI displays errors, contract tests shared with partner. No fabricated model predictions.

### Phase 07 --- MERN application generation engine

-   Build modular generators for React pages/forms, Express routes/controllers, Mongoose schemas, auth, configuration, package manifests, README and tests. Use approved templates and pinned dependencies.
-   First target: task management application with user-owned tasks, registration/login and CRUD. Generate from validated spec into a unique job directory. No arbitrary shell commands from model output.
-   Validate safe paths, reject traversal/symlinks, escape generated values, ensure deterministic output, prevent overwrites and cross-job contamination. Do not execute generated code yet.
-   Gate: expected manifest and snapshot tests pass, source parses, API/UI/schema references agree, invalid inputs rejected. Deliver sample generated project with clear unvalidated status.

### Phase 08 --- Isolated build and test engine

-   Propose Docker or equivalent isolation, approved dependency sources, commands, CPU/RAM/time limits, network policy and test database. Obtain explicit approval before executing generated code or opening connections.
-   Run untrusted builds in disposable non-root isolation, no host secrets, no Docker socket, no privileged mode, restricted mounts and network. Separate dependency acquisition from execution; use allowlisted commands, pinned dependencies and timeouts. If safe isolation unavailable, stop.
-   Build React, check backend syntax, run API and database integration tests, verify CRUD and ownership. Test harness must be independent of generated code where possible. Capture sanitized logs and exit codes.
-   Design the separate preview environment for Phase 10. Verify session isolation, resource limits, expiration, cleanup and denial of access to AutoCode credentials before enabling live previews.
-   Gate: known-good app passes, deliberately broken app fails, timeout and cleanup verified. Build success alone is not functional correctness.

### Phase 09 --- Autonomous correction engine

-   Implement error classification, bounded repair rules (e.g. missing approved import, template mismatch, invalid generated configuration), patch validation and re-build/re-test loop.
-   Proposed max three correction attempts; stop on repeated identical failure, unsupported error, timeout or security violation. Preserve original files and patch history. Never disable tests, weaken auth, install arbitrary packages or claim arbitrary code repair.
-   Gate: injected supported error repaired and tests pass; unsupported error produces explicit failure; retry limit and rollback tested. Report correction success rate with denominator.

### Phase 10 --- Job orchestration, interactive web preview, results and export

-   Connect validated spec, generator, isolated worker and correction loop through approved interfaces. Add durable job processing, bounded concurrency, restart handling, sanitized logs, progress and result manifests.
-   Propose and obtain approval for any new UI/API event, download or preview connection. Export ZIP with safe relative paths, no secrets, no node_modules, README and test report. An interactive web preview is required. Run generated applications in isolation on a separate origin with no AutoCode session or credentials. Keep preview execution disabled until the isolation and connection approvals are in place.
-   Open Preview by default for successful builds. Keep Code, Logs, Tests and authorized ZIP download available for the same build. Show a clear unavailable state with recovery when the preview fails or expires.
-   Gate for preview delivery: interact with the generated web app from the results workspace, complete a supported flow, inspect the matching source, and confirm another user cannot reach the preview. Verify shutdown and expiration. A screenshot or fixture cannot satisfy this gate.
-   Gate: prompt → mock spec → generated files → build/test → correction if needed → authorized download works. Verify failed jobs, retries, concurrent users and artifact isolation.

### Phase 11 --- Real Transformer integration

-   Partner provides inference service, schema version, supported capabilities, error semantics and representative evaluation examples. Confirm model is the custom trained Transformer.
-   Propose exact endpoint, authentication, timeout, data transfer and provider switch; wait for approval. Implement real adapter behind the same contract. Keep mock mode explicit and never silently fall back while claiming AI output.
-   Gate: unseen supported prompts produce valid specifications and runnable web apps with interactive previews tied to the same generated files; malformed output, timeout and unavailable service handled; compare mock versus real results. Record model version and limitations.

### Phase 12 --- Scope expansion and React Native mobile generation

-   Expand supported web application categories only after task-management MVP passes. Add reusable entity/relationship and feature templates, regression fixtures and independent functional tests.
-   **Approved technology direction: React Native for mobile application generation, not native Kotlin.** Keep the AutoCode generator frontend in React.js for the web. React Native is the target for *generated mobile applications*; do not confuse these two frontends.
-   Propose the React Native project setup and select an approach (Expo or React Native CLI) for explicit user approval before adding dependencies or scaffolding. Document any Android SDK/emulator requirements. Do not generate Kotlin source as the mobile deliverable.
-   Extend the shared specification contract with `platform: "mobile"` (and optionally `"web_and_mobile"` only if separately approved), mobile screens, navigation, forms, validation, authentication, API bindings and supported device capabilities. Coordinate these fields with Track A **before** model training targets are frozen. Preserve schema versioning and reject unsupported capabilities explicitly.
-   Build deterministic React Native templates for app entry, navigation, reusable screens/components, state and API client; include `package.json`, setup instructions, environment examples, and platform-specific configuration needed for a reproducible Android build. Reuse business rules and REST contracts where feasible; do not assume web DOM components can be copied into React Native.
-   Before any React Native app connects to an Express backend, proposes a device/emulator-accessible base URL, authentication, CORS/network policy if applicable, data exchanged, affected files, tests and rollback; **wait for the user's explicit connection approval**. This is separate from any earlier web frontend/backend approval.
-   Provide an interactive mobile preview of the generated React Native app from the results workspace using an approved isolated emulator or supported device environment. Keep Code, Logs and Tests available for that same build. A phone-shaped web example is only a Phase 02 fixture.
-   Validate a minimum mobile MVP (task management with login and task CRUD) using fixture-based generation first. Test installation/startup on a supported Android emulator or device, screen navigation, form validation, API error handling and end-to-end flows when approved. Include build/test logs and report emulator/device availability; mark unrun checks as NOT RUN.
-   Gate: user approves React Native approach and each required connection; a generated React Native project builds/starts and passes available functional tests on a supported Android emulator/device; existing web generation regression tests pass. Demonstrate a user interacting with the actual mobile app from Preview and inspecting the corresponding files. If either demonstration is missing, keep the phase open.

### Phase 13 --- Final QA, deployment and handover

-   Recheck the complete journey from requirements to interactive preview, code inspection, logs, tests and authorized export for both targets. Record isolation and teardown evidence for both preview environments.
-   Run full regression, accessibility, ownership/security, input limits, dependency review, isolation, recovery and performance tests. Evaluate end-to-end on held-out requirements agreed with Track A.
-   Record spec validity, build success, functional test pass rate, correction success, latency and unsupported requests with sample sizes. Do not claim general-purpose generation from limited tests.
-   Propose deployment architecture, domains, database, secrets management and cost; obtain approval for every external connection before deployment. Local demo remains an option if deployment is not approved.
-   Deliver reproducible setup, architecture, API docs, user guide, demo script, test evidence, limitations and final report. Gate: user reviews final acceptance and explicitly signs off.

## 6. Milestones and indicative schedule

  Weeks   Track B milestone   Track A dependency
  ------- ------------------- ---------------------------
  1       Phases 00--01       Agree initial contract
  2--3    Phases 02--03       Dataset preparation
  4--5    Phases 04--06       Contract fixtures
  6--7    Phase 07            No trained model needed
  8--9    Phases 08--09       No trained model needed
  10      Phase 10            Inference readiness check
  11      Phase 11            Trained model and API
  12+     Phases 12--13       Joint evaluation

This is an estimate, not a deadline commitment. React Native tooling/emulator setup, model quality, hardware, approvals and safe execution may extend it. Review progress weekly. Do not skip gates to meet dates.

## 7. Definition of done and initial status

A phase is complete only when approved scope is implemented, relevant tests actually pass, acceptance evidence is recorded, no unapproved connections exist, and the user reviews the report. If blocked, stop and propose alternatives. Maintain status per phase: NOT STARTED, APPROVED, IN PROGRESS, PARTIAL, BLOCKED, READY FOR REVIEW, ACCEPTED. All phases initially NOT STARTED; no repository inspection or implementation has been performed by the author of this plan.

## 8. First prompt to give Codex

> Read this entire plan and follow its approval protocol. Inspect the existing repository read-only, identify the current state, and propose Phase 00 only. Do not create or modify files, install dependencies, connect services, or start implementation until I explicitly approve. For every integration, including localhost frontend/backend links, ask separately before wiring it. At the end of each approved phase, provide the mandatory report and stop. Never advance automatically.

## 9. Outstanding decisions

Actual SRS, repository state, hardware, deadline, UI theme, package versions, React Native toolchain choice, database hosting, deployment and partner's final model contract are not verified. React Native is the user-selected mobile target; if legacy FYP documents still require Kotlin, raise the discrepancy for supervisor alignment without switching technologies automatically. The task-management MVP, specification-based generation, modular monorepo, tools and schedule are recommendations rather than approved requirements. Confirm these in Phase 00. The Markdown plan is an instruction artifact, not an enforcement mechanism: use Codex approval/sandbox settings and review changes to enforce the gates.
