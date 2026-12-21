# Phase 07 — MERN application generation

**READY FOR REVIEW** · 2026-12-16 · [Decision D46](decisions.md) · [Progress](progress.md)

## Objective and scope

The user requested “now start phase 7” after the offline generator proposal. Track B can now convert the Phase 06 web task manager example into separate React and Express source trees. The current input is a mock under the 0.1-draft contract. Track A and supervisor agreement remains open. The generator targets this profile only.

## Reproduce from the AutoCode root

1. Run `node --test backend/test/generator.test.js` to check generation in memory and in disposable test directories. The backend development packages must already be installed.
2. Run `npm --prefix backend run generate:sample` to write another local sample. If your terminal is already in AutoCode's backend folder, use `npm run generate:sample`.
3. Inspect the printed project folder and its sibling manifest.json. The initial local sample is `workspace/generated/4f2d3ae7-4654-48c1-848c-a7fe6a803515/project/`. Every invocation reserves a fresh ID. These files are intentionally ignored by Git.

The output has status **unvalidated**. Do not run the generated application on the host. No changes appear on the AutoCode dashboard.

## Changes and files

- Added [sample command](../backend/checks/generate.js) and updated [backend/package.json](../backend/package.json). It runs the existing offline mock against the [web request](../shared/examples/web.request.json).
- Added [generator](../backend/src/generator/index.js) and [workspace writer](../backend/src/generator/workspace.js). They validate both envelopes, order fields and operations consistently, generate models and the UI/API contract, and write a checksum manifest last. The manifest records mock provenance and never reports runtime success.
- Added [task templates](../backend/templates/task/) for React forms, shared CSS, HTML, Express actions, password hashing, one-hour in-memory sessions, owner-scoped task operations, checks and a README. The generator pins the same React, React DOM, Vite, Rolldown override, Express and Mongoose versions as the platform. No new dependencies were installed.
- Added [static and filesystem tests](../backend/test/generator.test.js) and a [13-file snapshot](../backend/test/generator.snapshot.json). Updated the documentation index, progress and decision log. No existing files removed. No changes to platform frontend or AI files.

## Verification

| Check | Expected | Observed |
| --- | --- | --- |
| `node --test backend/test/generator.test.js` | Deterministic output, parseable sources and valid references. Reject invalid input, unsafe paths, junctions and collisions. | PASS 7/7 |
| `npm --prefix backend test` | All backend regressions including the seven generator tests | PASS 35/35 |
| `npm run test:integration` | Existing accounts and projects still pass in memory | PASS 6/6 |
| `npm --prefix backend run lint` and `npm --prefix backend run format:check` | No warnings or formatting errors | PASS |
| `npm --prefix backend run generate:sample`, Get-FileHash and git check-ignore | Isolated sample, matching SHA-256 hashes, output excluded from Git | PASS 13 files and separate manifest |
| Generated build, generated backend checks, database, account isolation, keyboard and responsive browser review | Independent runtime evidence in isolation | NOT RUN. Generated code execution is deferred. No browser, screenshots or live services. |

## Acceptance checklist

- [x] Validate the draft request and response before creating output. Reject unsupported profiles.
- [x] Generate the expected source files and verify their byte counts and checksums.
- [x] Parse JS, JSX, JSON, HTML and CSS as text. Check local imports, screen actions, model constraints and owner filters against the draft.
- [x] Verify separate job directories, path safety, refusal to overwrite and the unvalidated sample label.
- [ ] User review of the template choices and report.

## Connections, limitations and decisions

No new platform connection, endpoint, port, proxy, database configuration, download or model service was added. The generated Express factory requires a separate application database connection and token reader. The React entry requires a transport supplied by an isolated runner. Until those are approved and supplied, account submission stays disabled. The generated checks use test doubles and have not run.

The template paths are fixed. Raw prompts never enter generated source. Only allowlisted identifiers and validated values enter models and JSON. The writer assumes a trusted local parent that other processes cannot modify during generation. Interrupted jobs can leave partial directories. Consumers must require a complete, verified manifest. Future isolated workers must recheck files before use. Direct package versions are pinned. Isolated dependency resolution and lockfiles remain future work.

## Next phase proposal

Phase 08 would design a disposable, non-root build and test environment, restricted dependency acquisition, test-only storage and resource limits. Check good and broken builds, two-account isolation, cancellation, timeouts and cleanup. Obtain separate decisions on isolation, dependencies, each connection and generated code execution before running any sample.

**STOP** — Awaiting review and Phase 08 approval.
