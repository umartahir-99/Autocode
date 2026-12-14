# Phase 01 — Independent project foundations

**Status: READY FOR REVIEW** · 2026-12-12 · Implementation checks passed on this Windows machine. User acceptance is pending.

## Objective and approvals

Build separate React and Express foundations and verify them offline. [D11–D13](decisions.md) record the user's instruction to start Phase 01, separate folder names, and explicit “approve” reply to the offline dependency proposal. Phase 00 architecture acceptance and Track A agreement remain open. The work does not depend on a settled model output.

## Files and behavior

| Location | Added or updated in Phase 01 |
| --- | --- |
| Both `frontend/` and `backend/` | Separate `package.json`, `package-lock.json`, `.env.example`, `eslint.config.js`, `.prettierrc.json` and `.prettierignore` files. Each project has independent lint, formatting and test commands. |
| `frontend/` | [Entry HTML](../frontend/index.html), [React entry](../frontend/src/main.jsx), [App](../frontend/src/App.jsx), `src/shell.css`, `src/styles.css`, [Vite config](../frontend/vite.config.js), `test/shell.test.js` and `test/react.test.js`. The shell explains offline limitations. A static fallback remains available. No UI routes or Phase 02 screens. |
| `backend/` | [Express factory](../backend/src/app.js), [health handler](../backend/src/controllers/health.js), `test/health.test.js` and `test/express.test.js`. Liveness returns only a status. No readiness claim or route registration. |
| Workspace | Created `AI/` for Track A and left it empty. Added `.editorconfig`, `.gitignore` and [README](README.md). Updated [AGENTS.md](AGENTS.md), [architecture](architecture.md), [decisions](decisions.md), [progress](progress.md) and this report. |

Installed dependencies and frontend build artifacts are ignored. No intentional source removals. Additional temporary files appeared during the first run and were absent from the final tree. The final verification used a fresh copy of the current sources.

## Package decisions

- Frontend uses React and React DOM 19.2.8, Vite 8.3.2, @vitejs/plugin-react 6.1.1, Tailwind CSS and @tailwindcss/vite 4.3.3.
- Backend uses Express 5.3.0. Both projects use ESLint 10.11.0, @eslint/js 10.0.1, Prettier 3.9.8 and the built-in Node test runner.
- The first offline install selected Rolldown 1.2.13, which requires uncached @oxc-project/types 0.153.0. The frontend manifest pins Vite's existing transitive dependency to 1.2.12, within Vite's declared range. All approved direct pins are unchanged.
- The default npm launcher previously returned EPERM in the restricted environment. The permitted installation and verification commands used Node 22.15.1 and npm 11.6.0. No global configuration was changed.

## Commands and test evidence

Both install commands used `--offline --ignore-scripts --no-audit --no-fund`. npm update checks were disabled. All final checks used the sources present after the early file changes.

| Check | Expected | Observed | Result |
| --- | --- | --- | --- |
| `npm.cmd install` then `npm.cmd ci` in fresh temporary copies | Resolve approved versions from cache | 161 frontend and 142 backend packages installed in each run after correcting Rolldown | PASS |
| `npm.cmd ls --depth=0` and lock inspection | Exact direct pins and integrity metadata | All direct versions matched. 303 lock entries across both projects contained integrity metadata. | PASS |
| `npm.cmd run lint` and `npm.cmd run format:check` | No errors, warnings or mismatches | The first lint identified a missing URL import. Added the explicit node:url import. Both final projects passed. | PASS |
| Frontend `npm.cmd test` | Render the component and verify fallback, labels, offline disclosure and local assets | 3 of 3 passed, including a Vite-compiled React render | PASS |
| Backend `npm.cmd test` | One 200 JSON response, no request reflection and no socket | 2 of 2 passed using a test double and Express serialization | PASS |
| Frontend `npm.cmd run build` | Standalone local HTML with usable asset paths | Vite produced HTML, a deferred classic script and CSS. Both local references resolved. | PASS |
| PowerShell `Get-FileHash` | Clean copy matches workspace | 16 frontend files including all three build outputs and 9 backend files matched byte for byte | PASS |
| Local Python source and manifest checks | No obvious credential literals, service calls or populated environment examples | None detected within checked project sources and manifests. This is a limited static check. | PASS |
| `git status --short` and tracked-secret review | Inspect tracked files if Git exists | The workspace is not a Git repository. No tracked files to inspect. | NOT RUN |
| Browser layout, keyboard navigation and screenshots | Desktop, tablet and mobile evidence | No local HTTP listener approved. Static markup assertions do not establish visual or browser accessibility results. | NOT RUN |

## Acceptance and reproduction

- [x] Independent manifests, lockfiles, environment examples and ignore rules.
- [x] Offline React render and reproducible production build on Windows.
- [x] Express liveness unit tests with no route or listener.
- [x] Clean offline installation, linting and formatting in both projects.
- [ ] User review. Recheck Git-tracked files when source control is available.

Follow the [local instructions](README.md) and open `frontend/dist/index.html`. The offline build relies on a single classic script so the browser can load it from disk. Revisit the build configuration if a later phase introduces code splitting. The cache is machine-specific. Temporary verification copies remain under the Windows temporary directory. No registry audit was performed offline.

**Connections.** No integration requested, approved or implemented. No route bindings, HTTP listeners, runtime API calls, database, analytics, external assets or model access. Registry identifiers in lockfiles describe package provenance. No packages were downloaded.

## Phase 02 proposal

After review, build the landing page, mock authentication, dashboard, project list, generator, progress and read-only result workspace in `frontend/src/` with local fixtures and component tests in `frontend/test/`. Use the existing tokens and explicit simulation labels. Cover success, failure, correction, empty states, validation, keyboard access and responsive screens. Run lint, formatting checks, tests and the production build. Risks include confusing simulations with real jobs and narrow-screen overflow. Propose React Router versions, each route binding and any local preview connection separately before use. No change to the backend or Track A is proposed.

**STOP — Awaiting Phase 01 review and explicit Phase 02 approval.**
