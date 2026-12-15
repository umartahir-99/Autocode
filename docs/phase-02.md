# Phase 02 — Offline frontend experience

**Status: READY FOR REVIEW** · Updated 2026-12-14 · Browser verification and UI acceptance pending.

## Current frontend · 2026-12-14

[D26](decisions.md) supersedes the earlier interactive demo. The dashboard and project list start empty. Sign-in and registration cannot collect credentials. Users can fill out the New project form, but saving is disabled and unsaved text is discarded when leaving. All eight routes remain available. A link to an absent project returns a recovery screen. Progress and the Preview, Code, Logs and Tests panels use supplied data or show empty states.

Removed the demo simulator and its test-only folder. Offline tests now supply data directly to the screens. The preview lives with the results tabs in [Results.jsx](../frontend/src/pages/Results.jsx). Dashboard counts use a single pass, and the table reuses one date formatter.

| Offline check | Expected | Observed | Result |
| --- | --- | --- | --- |
| `npm run lint` and `npm run format:check` in frontend | No errors | Both clean | PASS |
| `npm test -- --test-reporter=spec` | No fabricated content on default routes, zero dashboard counters, no submission without handlers and correct fallback states | 24 checks passed after removing simulator-only tests and the extra fixture discovery. Coverage includes all eight routes, dashboard limits, failures and supplied logs. | PASS |
| `npm run build` and inspection of HTML, JS and CSS | No seeded projects or simulated messages | 30 modules bundled. All 25 checked demo markers absent. Empty-state messages and route patterns present. | PASS |
| Manual browser review | Check desktop, tablet, phone and keyboard behavior | Reserved for the user | NOT RUN |

### Integration order

As each service becomes available, verify one step before proceeding. Start with registration, sign-in and sign-out. Check that a new account has no projects, then create, retrieve, update and delete a project. Confirm persistence after reload and separation between accounts. Next check run progress, errors and retry. Finally verify that the preview, files, logs and test results all belong to the same build. Check each target when its implementation is ready.

## Earlier Phase 02 work

The following records describe the implementation before D26. Historical checks and screenshots may refer to samples that are no longer present in the application.

### Scope and approvals

The user requested “start the phase” after the [Phase 02 proposal](phase-01.md). [D16–D18](decisions.md) cover the standalone experience and the outstanding decisions. The goal is to walk through a generation workflow with explicit simulation labels. D20 subsequently authorized the [local frontend](http://127.0.0.1:5173/) for development. Updated `frontend/package.json` and `frontend/vite.config.js` to serve it with `npm run dev` and retain `npm run watch` for offline builds. D25 subsequently authorized React Router and all eight client-side routes. No WebSockets or backend integration were added.

The D20 check verified one loopback listener on 127.0.0.1 port 5173, an HTTP 200 response and the rendered AutoCode headline and demo button in Chrome. Refresh the browser manually after changes.

## Routing and offline checks · 2026-12-14

[Decision D25](decisions.md) covers the terminal install and the eight routes below. Updated `frontend/package.json`, its lockfile, `src/main.jsx`, `src/App.jsx`, `src/App.css`, `test/react.test.js` and the production build settings in `vite.config.js`. The HashRouter reads the address fragment. Sidebar links expose the current page and support native link actions. Unknown paths offer a return home. Missing project IDs offer a return to the project list. Incomplete or failed runs cannot expose completed results.

| Terminal check in frontend | Expected | Observed | Result |
| --- | --- | --- | --- |
| `npm.cmd install react-router-dom@7.18.4 --save-exact --offline --ignore-scripts --no-audit --no-fund` and `npm.cmd ls react-router-dom react-router react react-dom --offline` | Use cache and keep existing React versions | Router packages 7.18.4, React and React DOM 19.2.8 | PASS |
| `npm run lint` and `npm run format:check` | Clean source | Both passed | PASS |
| `npm test -- --test-reporter=spec` | Render each hash including the two targets, check links, missing projects, unknown screens and in-memory Back and Forward | 24 passed, 0 failed, including four new route checks | PASS |
| `npm run build` and `node --check` on the emitted script | Self-contained offline page | 31 modules, one local stylesheet and one classic script. Build-only handling of module metadata resolved initial warnings. Syntax and bundled paths verified | PASS |
| Real browser history, refresh, focus and responsive layouts | User checks in the browser | NOT RUN by the assistant at the user's request | NOT RUN |

## Interactive results and styles · 2026-12-14

Under [D22 and D23](decisions.md), completed projects now open on **Preview**. This offline example supports adding, checking, removing and resetting list items. **Code** retains the read-only files, **Logs** shows the same simulated events as progress and **Tests** explains the eight fictional checks. These tabs remain mounted so that changing tabs keeps preview edits and file selection. Leaving the results screen resets the example. The task list, notes and books are sample data. The mobile view is a phone-shaped illustration. No generated app runs in Phase 02.

Added `Preview.jsx`. The preview now lives in [Results.jsx](../frontend/src/pages/Results.jsx). Updated App, Landing, Run, shared UI, project fixtures, the HTML entry, main.jsx and all three frontend test files. Consolidated shell.css, styles.css, landing.css and workspace.css into [index.css](../frontend/src/index.css) for shared styling and [App.css](../frontend/src/App.css) for screen layouts. Updated the plan, design brief, architecture, design system, threat model, README, decisions and progress. No added dependency, connection, backend or AI change.

| Check from frontend | Expected | Observed | Result |
| --- | --- | --- | --- |
| `npm ls --depth=0 --offline` | Installed frontend toolchain | React and React DOM 19.2.8, Vite 8.3.2 and all declared direct packages present | PASS |
| `npm run lint` and `npm run format:check` | No errors | Both clean | PASS |
| `npm test` | Preview defaults, tab relationships, input actions, logs, web and mobile examples, forms, files and unavailable projects | 20 passed, 0 failed, including server-rendered markup and fixture updates | PASS |
| `npm run build` | Local bundle containing both stylesheets | Vite compiled 23 modules. Checked the emitted CSS for theme, forms, workspace, tab and preview rules | PASS |
| Browser, keyboard and responsive checks on revised workspace | Review at 1440, 768 and 390 px | NOT RUN by request. Browser review is reserved for the user | NOT RUN |

The offline tests verify that a missing project offers a focusable heading and a way back. A running or failed project cannot display a successful preview. Browser focus behavior and URL history still require manual review. URL support was added in D25.

## Form revisions · 2026-12-14

[D21](decisions.md) records the requested changes. New project asks only for a name, target platform and description. Sign-in and sign-up have simpler labels, password guidance and one short demo reminder. The landing page still offers **Explore the demo**. No guest button appears in the account forms.

The frontend changes cover `src/pages/Forms.jsx`, `src/App.jsx`, `src/workspace.css`, `src/fixtures/projects.js`, `test/projects.test.js` and `test/react.test.js`. The private root package forwards `npm run dev` to the existing frontend script.

| Check from frontend | Expected | Observed | Result |
| --- | --- | --- | --- |
| `npm run lint` and `npm run format:check` | Clean source | No errors or formatting differences | PASS |
| `npm test` | Only three project inputs, both platforms, validation, retry and simplified access forms | 15 passed, 0 failed | PASS |
| `npm run build` | Offline bundle | Vite compiled 24 modules | PASS |
| Browser, keyboard and responsive review of revised forms | Check desktop, tablet and phone layouts and form submissions | User will verify manually. Browser automation declined. | NOT RUN |

## Implementation and files

- Updated `frontend/index.html`, `frontend/eslint.config.js`, `frontend/src/main.jsx`, [App.jsx](../frontend/src/App.jsx) and `frontend/src/shell.css`. Added `frontend/src/landing.css`, `frontend/src/workspace.css`, [shared UI](../frontend/src/components/UI.jsx) and offline examples in `src/fixtures/projects.js`. D26 later removed the examples.
- Added [Landing](../frontend/src/pages/Home.jsx) with a selectable requirement, specification illustration and code sample, [Forms](README.md#website-pages) with mock sign-in, registration and project creation, [Projects](../frontend/src/pages/Projects.jsx) with dashboard counts, filterable projects and deletion confirmation, and [Run](../frontend/src/pages/Results.jsx) with progress, logs, recovery and read-only files.
- Updated `frontend/test/react.test.js` and `frontend/test/shell.test.js`. Added `frontend/test/projects.test.js`. Updated [progress](progress.md), [decisions](decisions.md) and [README](README.md). Added this report and screenshots in `docs/evidence/`. Removed no source files.
- The demo uses existing React, CSS, Tailwind and local vector artwork. Inter falls back to a system font when absent. The user's brief takes precedence over marketing templates, external assets and animations. The original inspiration screenshots were unavailable.

## Original verification · 2026-12-12

| Check | Expected | Observed | Result |
| --- | --- | --- | --- |
| `npm.cmd --prefix frontend run lint` and `npm.cmd --prefix frontend run format:check` | No lint warnings or style differences | Passed after formatting | PASS |
| `npm.cmd --prefix frontend test` | Component rendering, fallback, limits, filtering, simulated outcomes and platform-specific fixtures | Node reported 14 passing checks and zero failures. The original fallback assertion was updated to accept line wrapping. | PASS |
| `npm.cmd --prefix frontend run build` | Standalone local bundle | Vite compiled 24 modules and emitted local HTML, CSS and JS | PASS |
| Local Chrome interaction checks | Follow the mock journey without services | 20 assertions passed including skip focus, invalid fields, guest data, search, deletion cancellation, failed run, correction, retest, file selection, mobile sample and exit | PASS |
| Responsive layout | Desktop, tablet and phone capture | Inspected 1440 × 900, 768 × 1024 and 390 × 844 evidence. Adjusted headline wrapping and tablet badge. | PASS |
| Browser history, deep links and route tests | Approved React Router configuration | Awaiting dependency and binding approvals | NOT RUN |
| Full keyboard, screen-reader and physical device checks | Manual accessibility and device review | Only markup, focus assertions and browser viewport checks performed | NOT RUN |

The browser checks used headless Chrome with a temporary profile, the local production assets and temporary interaction scripts. Narrow widths used fixed-size frames because Chrome's minimum window width cropped the initial phone screenshot. The design skill's HTTP-based checks were not run. No localhost listener was needed. The mock result’s eight example checks are fictional fixture values and are separate from the frontend test results.

## Original evidence · 2026-12-12

| Screen | Desktop | Tablet | Phone |
| --- | --- | --- | --- |
| Landing | [1440](evidence/landing-desktop.png) | [768](evidence/landing-tablet.png) | [390](evidence/landing-mobile.png) |
| Dashboard | [1440](evidence/dashboard-desktop.png) | [768](evidence/dashboard-tablet.png) | [390](evidence/dashboard-mobile.png) |

These screenshots predate the form revisions. Additional phone checks cover [registration](evidence/register-mobile.png), [new project](evidence/generator-mobile.png) and [read-only files](evidence/files-mobile.png).

## Acceptance and limitations

- [x] Eight offline screens with local state, validation, loading, empty and error states.
- [x] Success, failure and correction fixtures isolated in tests.
- [x] No sample projects, simulated authentication, invented results or preview content in the frontend.
- [x] Result panels and platform-specific layouts retained for later integration.
- [ ] Manual keyboard and responsive review of the revised screens.
- [x] React Router with eight approved routes, initial hash renders and in-memory navigation tests.
- [ ] Browser Back, Forward and direct reload verification.
- [ ] User UI review and acceptance.

No persistent user data, generation, build execution or authentication is connected. The current browser UI is ready for review.

## Approved routes and review

The following client-only bindings are approved and implemented. Append the fragment to the local site or the built index.html file.

| ID | Browser hash | Destination |
| --- | --- | --- |
| 1 | `#/` | Landing |
| 2 | `#/login` | Sign-in |
| 3 | `#/register` | Registration |
| 4 | `#/dashboard` | Dashboard |
| 5 | `#/projects` | Project list |
| 6 | `#/new` | New project |
| 7 | `#/progress/:id` | Run progress |
| 8 | `#/result/:id` | Preview, Code, Logs and Tests |

Only the screen name and optional project ID enter the URL fragment. Navigation sends no credentials or form data. The server host, port and CORS settings are unchanged.

1. Open the [dashboard](http://127.0.0.1:5173/#/dashboard) and verify four zero counters and an empty list. Open **My projects**, then use Back and Forward.
2. Open **New project**, check the three fields and the disabled action. Verify sign-in and sign-up are unavailable.
3. Check `#/result/1` and `#/progress/3`. Both should show **Project unavailable** and offer a return to the empty list.

## Next phase

After Phase 02 acceptance, Phase 03 would cover offline Express domain logic, input validation, ownership checks, job state transitions and in-process negative tests. Package selection, authentication design and individual endpoint bindings need separate proposals. No Phase 03 implementation has started.

**STOP — Awaiting browser review and Phase 02 acceptance.**
