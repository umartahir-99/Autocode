# Working on AutoCode

Read [Plan.md](Plan.md) in full first, then [design.md](design.md), this file, [progress](progress.md), the latest `docs/phase-NN.md` report and the [decision log](decisions.md). Inspect the workspace and Git status before work. Preserve user edits. The v1.1 plan governs scope and approvals. The v1.0 brief governs visual design. Raise conflicts with the user before proceeding.

## Approval procedure

1. Propose only the next phase with objective, files, dependencies, commands, risks, tests, design choices where applicable and decisions needed. Wait for explicit approval. Record the date, phase, status, scope and evidence in the decision log.
2. Stay within that phase. Obtain separate approval for new dependencies, downloads or services, architecture or stack changes, migrations, destructive actions, pushes or merges, credential access and execution of generated code. Never bypass sandbox restrictions.
3. Before **each** new or changed connection, even localhost, request its own explicit approval. Include purpose, source and destination, URL or configuration key, port, method, payload, provider, authentication, CORS, data exposure, files, verification and rollback. Ask the user to approve, reject or revise. Never request secrets in chat.
4. This includes route bindings, API base URLs, service calls, proxies, auth transport, database and inference configuration, streaming, external links, remote assets, network exposure and deployment. Documentation and offline fixtures do not authorize wiring. If declined, stay offline or record a blocker.
5. Run relevant tests and record expected and actual results. For UI work include accessibility and desktop, tablet and mobile checks. Label unavailable checks NOT RUN with reasons. Never mark a failed or unverified gate complete.
6. Use the full report template in Plan.md section 2 for `docs/phase-NN.md`. Update progress and decisions, present the report and stop. Await review and explicit next-phase approval. A report is never approval.

## Boundaries

- Use the user's folder names `frontend/`, `backend/` and `AI/` in place of the plan's proposed `client/`, `server/` and `ai/`. Keep shared JSON schemas and examples in `shared/`. Keep all project Markdown in `docs/`, including the [model contract](inference.md) and phase reports. These paths supersede the original folder examples in the briefs.
- Track A owns data, tokenizer, Transformer, training, evaluation and inference. Leave partner work and `AI/` untouched. Do not substitute an external model.
- AutoCode itself uses React for web. Generated mobile apps target React Native. Flag legacy Kotlin requirements for supervisor review.
- Keep fixtures identifiable. Never present a simulated run as a model prediction or a tested build. Do not run generated projects on the host.
- Keep secrets, private inputs, generated workspaces, datasets and checkpoints out of source control.
