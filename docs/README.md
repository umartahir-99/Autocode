# AutoCode

AutoCode will generate and validate web and React Native applications from requirements. In [step 5.4](phase-05.md), the React development app supports health checks, registration, sign-in and logout.

**[Open the built offline preview](../frontend/dist/index.html)** after building. The page uses a local script and stylesheet. You can open the file directly without starting a server. Choose **Open workspace** to see the empty dashboard. The project form is editable, but saving, authentication and generation are unavailable until integration. [The source HTML](../frontend/index.html) contains the static fallback.

| Folder | Purpose |
| --- | --- |
| `frontend/` | React, Vite, Tailwind CSS and offline rendering tests |
| `backend/` | Express API with memory and MongoDB stores, job rules and in-process tests |
| `AI/` | Reserved for Track A. Git omits empty folders. |
| `shared/` | Shared JSON schema and offline examples |
| `docs/` | Architecture, decisions and phase reports |

## Documentation

| Topic | Files |
| --- | --- |
| Project instructions | [Working agreement](AGENTS.md) · [Implementation plan](Plan.md) · [Design brief](design.md) |
| Engineering | [Architecture](architecture.md) · [Design system](design-system.md) · [Threat model](threat-model.md) · [Git workflow](git-workflow.md) |
| Contracts | [Platform API](api-contract.md) · [Model handoff](inference.md) |
| Delivery | [Progress](progress.md) · [Decision log](decisions.md) · [Phase 00](phase-00.md) · [Phase 01](phase-01.md) · [Phase 02](phase-02.md) · [Phase 03](phase-03.md) · [Phase 04](phase-04.md) · [Phase 05](phase-05.md) |

Keep all project Markdown directly in `docs/`, including future `phase-NN.md` reports. The original briefs use earlier filenames and folder examples. Use the paths in this index. Run commands from the project root.

[VS Code workspace settings](../.vscode/settings.json) hide installed dependencies, generated output and skill files from Explorer. Expand either project's `package.json` to see its lockfile and tooling configuration.

## Frontend development

Global styles, Tailwind, theme tokens and shared controls live in [index.css](../frontend/src/index.css). The HTML entry loads them for both the fallback and React. [App.css](../frontend/src/App.css) contains page layouts and responsive styles.

Run the following command once from the project root or from `frontend/`.

```powershell
npm run dev
```

Open [AutoCode on this computer](http://127.0.0.1:5173/) and keep the terminal open. Refresh manually after saving changes. Vite listens only on IPv4 loopback and stops with Ctrl+C. If the port is busy, check whether the app is already running before starting another copy.

Open the [dashboard](http://127.0.0.1:5173/#/dashboard). The header shows **API online** or **API unavailable** after one request. Use **Check API again** after starting or stopping the backend. The workspace remains usable with the backend off. The file preview skips this check.

With the backend running, [sign up](http://127.0.0.1:5173/#/register) or [sign in](http://127.0.0.1:5173/#/login) with an existing test account. Registration saves a development account in Atlas and leaves you signed out. After Vite configuration changes, stop the frontend with Ctrl+C, run `npm run dev` again and reload the page to avoid 404 responses from the older process.

Sign-in opens the dashboard. Use **Sign out** in the workspace header to revoke the current session. Refresh clears the session in this tab. The server session can last for an hour unless revoked. Keep passwords and token values out of screenshots and logs. Workspace routes remain accessible without signing in until step 5.5.

For the file-based preview, run `npm run watch` in `frontend/` and open [frontend/dist/index.html](../frontend/dist/index.html).

### Website pages

Open the local links with Vite running. Each page has its own React file in `frontend/src/pages/`. The [route definitions](../frontend/src/routes.js) map page names to paths and titles. [App.jsx](../frontend/src/App.jsx) selects the screen and manages the session.

| Page | Local address | Source |
| --- | --- | --- |
| Home | [#/](http://127.0.0.1:5173/#/) | [Home.jsx](../frontend/src/pages/Home.jsx) |
| Sign in | [#/login](http://127.0.0.1:5173/#/login) | [Login.jsx](../frontend/src/pages/Login.jsx) |
| Sign up | [#/register](http://127.0.0.1:5173/#/register) | [Register.jsx](../frontend/src/pages/Register.jsx) |
| Dashboard | [#/dashboard](http://127.0.0.1:5173/#/dashboard) | [Dashboard.jsx](../frontend/src/pages/Dashboard.jsx) |
| My projects | [#/projects](http://127.0.0.1:5173/#/projects) | [Projects.jsx](../frontend/src/pages/Projects.jsx) |
| New project | [#/new](http://127.0.0.1:5173/#/new) | [NewProject.jsx](../frontend/src/pages/NewProject.jsx) |
| Generation progress | `#/progress/:id` | [Progress.jsx](../frontend/src/pages/Progress.jsx) |
| Project results | `#/result/:id` | [Results.jsx](../frontend/src/pages/Results.jsx) |
| Unavailable page or project | Unknown URL or missing project | [NotFound.jsx](../frontend/src/pages/NotFound.jsx) |

The dashboard shows totals and up to five recent projects. My projects has search, filtering and sorting. Progress and results need an existing project ID. Unfinished projects show progress. Project data integration is pending, so the default lists are empty. Test records stay in `frontend/test/`.

Page links support browser history and opening a new tab. Each tab starts with its own empty session. Refresh keeps the address and clears unsaved inputs. The [workspace layout](../frontend/src/components/Workspace.jsx), [account form](../frontend/src/components/AccountForm.jsx), [project table](../frontend/src/components/ProjectTable.jsx) and [common controls](../frontend/src/components/UI.jsx) are shared.

## Backend development

With [Atlas configured](phase-04.md), run this in a separate terminal from the project root.

```powershell
npm --prefix backend run dev
```

Inside `backend/`, use `npm run dev`. Wait for the startup message, then send `GET http://127.0.0.1:5000/api/health` in Postman. Use the [Phase 5.1 checks](phase-05.md) for expected results. Stop with Ctrl+C.

## Reproduce the checks

Verified on Windows with Node.js 22.15.1 and npm 11.6.0. Run from the project root. The current workspace already has installed packages. For a fresh copy, first run the following with a populated local npm cache. Use fresh folders because `npm ci` replaces the selected project's installed dependencies.

```powershell
npm.cmd --prefix frontend ci --offline --ignore-scripts --no-audit --no-fund
npm.cmd --prefix backend ci --offline --ignore-scripts --no-audit --no-fund
```

Run the checks and create the offline build.

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run format:check
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run format:check
npm.cmd --prefix backend test
```

The tests render React in memory after compiling JSX and exercise the API client, proxy, Express routes and job rules without a listener. No environment file, credentials or service setup is required for these checks. See the [development proxy routes](api-contract.md). If the cache is incomplete, the offline installation will fail. Downloads require separate approval.

For the separate Atlas checks, see [Phase 04 setup and verification](phase-04.md). The standard tests stay offline. See [progress](progress.md), [Phase 02](phase-02.md) and [Phase 03](phase-03.md).
