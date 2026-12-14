# AutoCode

AutoCode will generate and validate web and React Native applications from requirements. Phase 02 provides the React workspace and Phase 03 provides the offline Express API. The two are not connected yet.

**[Open the built offline preview](../frontend/dist/index.html)** after building. The page uses a local script and stylesheet. You can open the file directly without starting a server. Choose **Open workspace** to see the empty dashboard. The project form is editable, but saving, authentication and generation are unavailable until integration. [The source HTML](../frontend/index.html) contains the static fallback.

| Folder | Purpose |
| --- | --- |
| `frontend/` | React, Vite, Tailwind CSS and offline rendering tests |
| `backend/` | In-memory Express API, job rules and in-process tests |
| `AI/` | Reserved for Track A. Git omits empty folders. |
| `shared/` | Shared JSON schema and offline examples |
| `docs/` | Architecture, decisions and phase reports |

## Documentation

| Topic | Files |
| --- | --- |
| Project instructions | [Working agreement](AGENTS.md) · [Implementation plan](Plan.md) · [Design brief](design.md) |
| Engineering | [Architecture](architecture.md) · [Design system](design-system.md) · [Threat model](threat-model.md) · [Git workflow](git-workflow.md) |
| Contracts | [Platform API](api-contract.md) · [Model handoff](inference.md) |
| Delivery | [Progress](progress.md) · [Decision log](decisions.md) · [Phase 00](phase-00.md) · [Phase 01](phase-01.md) · [Phase 02](phase-02.md) · [Phase 03](phase-03.md) |

Keep all project Markdown directly in `docs/`, including future `phase-NN.md` reports. The original briefs use earlier filenames and folder examples. Use the paths in this index. Run commands from the project root.

[VS Code workspace settings](../.vscode/settings.json) hide installed dependencies, generated output and skill files from Explorer. Expand either project's `package.json` to see its lockfile and tooling configuration.

## Frontend development

Global styles, Tailwind, theme tokens and shared controls live in [index.css](../frontend/src/index.css). The HTML entry loads them for both the fallback and React. [App.css](../frontend/src/App.css) contains page layouts and responsive styles.

Run the following command once from the project root or from `frontend/`.

```powershell
npm run dev
```

Open [AutoCode on this computer](http://127.0.0.1:5173/) and keep the terminal open. Refresh manually after saving changes. Vite listens only on IPv4 loopback and stops with Ctrl+C. It will report a busy port instead of switching ports. No backend is needed.

The eight [Phase 02 routes](phase-02.md) use URL fragments. Start at the [dashboard](http://127.0.0.1:5173/#/dashboard) or [new project form](http://127.0.0.1:5173/#/new). Refresh keeps the address and clears unsaved inputs. Project-specific links show an unavailable state until data is supplied. Small test records live only in `frontend/test/*.test.js`.

For the file-based preview, run `npm run watch` in `frontend/` and open [frontend/dist/index.html](../frontend/dist/index.html).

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

The tests render React in memory after compiling JSX and exercise Express routes and job rules without a listener. No environment file, credentials or service setup is required. The Vite development server serves the frontend only. The API has no network listener or backend startup command. If the cache is incomplete, the offline installation will fail. Downloads require separate approval.

See [progress](progress.md), [Phase 02](phase-02.md) and [Phase 03](phase-03.md).
