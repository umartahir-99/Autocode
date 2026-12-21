# Private tasks

**UNVALIDATED** — generated from the AutoCode task manager draft. No build, runtime test or security review has been performed on this output. Do not run this sample on the host.

## Structure

The React frontend and Express backend each have their own package manifest. Both read shared/contract.json. The backend uses Mongoose models scoped to a separate application database. Session tokens expire after one hour or on process restart.

## Isolated setup for Phase 08

1. Provision isolated dependencies for each package and a dedicated disposable MongoDB database. Never supply platform credentials.
2. The worker must supply an open application connection and a synchronous token reader to createApp(connection, readToken) from backend/app.js. No listener or database address is configured.
3. Supply the approved transport as window.taskTransport before loading the frontend entry point. It receives the method, resolved path, body and optional token in one object. Resolve with parsed data or null on an empty success. Reject failures with a numeric status.
4. Inside the approved isolated worker, use the frontend build script and backend test script. The included tests use in-memory doubles. Independently verify routes, database persistence, authentication, validation and isolation between two accounts before marking a build successful.

Until transport is supplied the interface stays disabled. No generated code should be executed on the AutoCode origin.
