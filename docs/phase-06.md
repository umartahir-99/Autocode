# Phase 06 — Mock AI and specification validation

**PARTIAL** · 2026-12-16 · [D45](decisions.md) · [Progress](progress.md)

## Objective and approved scope

Exercise the proposed Track A handoff offline before a trained model is available. The user initiated Phase 06 following the offline adapter proposal. D26 keeps examples out of live projects. D06 and D07 leave the final output format and partner agreement open.

## Implementation and files

- Added [inference.js](../backend/src/inference.js) with explicit mock selection, independent responses, a five-second default timeout, cancellation and safe failures.
- Added [specification.js](../backend/src/specification.js) to validate the existing draft contract, including platform and stack, authentication, ownership, forms, database constraints, API operations and required tests.
- Added [controlled messages](../shared/inference-errors.json) and updated [Progress.jsx](../frontend/src/pages/Progress.jsx) to render structured failures as accessible alerts without exposing provider messages or IDs. Existing stage and retry controls remain unchanged.
- Added [contract tests](../backend/test/inference.test.js) and extended [React rendering tests](../frontend/test/react.test.js). Updated [handoff](inference.md), [index](README.md), decisions and progress. No files removed, packages installed or Track A files changed.

## Commands, verification and evidence

Run from the AutoCode root in PowerShell. For the first row, only Node and the repository files are required. The other checks use the installed packages.

| Command or check | Expected | Outcome |
| --- | --- | --- |
| `node --test backend/test/inference.test.js` | Accept the coherent web example, reject unsupported input and malformed output, handle failure and timeout | PASS 8/8, including 22 invalid specification variants |
| `npm --prefix backend test` | Contract checks and previous backend tests pass | PASS 28/28 including the eight above |
| `npm --prefix frontend test` | Render all six known failure codes and a safe fallback with no provider details | PASS 60/60 |
| `npm run test:integration` | Existing authentication and project operations remain intact in memory | PASS 6/6 |
| `npm run lint` and `npm run format:check` inside each package | No lint or formatting issues | PASS after formatting new backend files with local Prettier |
| `npm --prefix frontend run build` and bundle inspection | Build offline and keep mock examples out of the browser | PASS. Found the timeout message. No web prompt, mobile fixture ID or cross-account test token found. |
| Browser, keyboard, desktop, tablet and mobile layout | Review the live error flow | NOT RUN. Browser review stays with the user and live job transport remains open. No screenshots. |

The sandbox initially blocked Node path resolution. The authorized local run exposed a missing success-status check. A response marked failed could pass with a valid specification. The validator now requires the draft success status and the regression test passed on rerun.

## Acceptance and limitations

- [x] The versioned web fixture passes. Requests with additional requirements and mobile requests return unsupported errors.
- [x] Invalid shapes, unsafe bindings, broken authorization, unknown versions and inconsistent specifications fail. Stalled calls time out and provider exceptions produce controlled errors.
- [x] The Progress component renders errors in offline React tests. No fabricated model predictions, generated files or simulated job completions appear in the application.
- [ ] Track A receives and reviews the [contract tests and examples](inference.md) and agrees the contract. No external sharing or sign-off has occurred.

**Connections** — No new connections were proposed, approved or implemented. The adapter runs only when explicitly invoked. No listener, browser, MongoDB, HTTP mock, external model or generated application was started. Phase 05 job submission and status polling remain separate decisions. End-to-end display of inference failures is unverified.

**Decisions and risks** — The exact prompt match is a temporary mock restriction. Nonempty warnings are rejected until Track A and Track B agree on how to handle omitted requirements. The hand-written checks cover the current closed profile. Changes to the JSON Schema require corresponding validator and test review. The provider label is returned to the caller. Durable job provenance awaits orchestration.

## Next phase proposal

After contract review and approval, Phase 07 would generate a MERN task manager from validated input using approved templates. Test deterministic manifests, safe paths, syntax and matching UI, API and database references. Review template dependencies separately. No generated code execution is included.

**STOP** — Awaiting review and explicit approval before starting Phase 07.
