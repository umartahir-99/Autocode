# Proposed source control workflow

The workspace had no Git repository at discovery. No repository, branch, remote or hosting service has been created.

1. After approval, use a private repository with separate client, server, shared contract and partner-owned areas. Confirm the owner, default branch and access model before connecting a remote.
2. Before staging anything, review ignore rules for environment secrets, credentials, dependencies, generated workspaces, logs, datasets, checkpoints and build output. Commit only sanitized environment examples and reviewed lockfiles.
3. Work on a phase branch such as `phase/02-offline-ui`. Inspect the current branch, working tree, staged diff and user edits. Stage only reviewed paths. Keep partner files untouched.
4. Attach the phase report, test results, limitations, design evidence where relevant and exact connection decisions to the review. Require joint review of contract changes with Track A. Version incompatible changes and retain regression examples.
5. Obtain permission before a push or merge. After review, record acceptance in the decision log. Never rewrite history or discard user changes as an automatic recovery step.

For rollback, isolate the affected change, preserve unrelated work and propose a reviewed revert with repeatable checks. Data changes need a separate migration and recovery plan.
