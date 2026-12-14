# Track A and Track B handoff

**0.1-draft · pending partner and supervisor review.** This is a discussion sample for one generated app. Nothing here freezes a training target or configures a service.

## Review in this order

1. Read [the web request](../shared/examples/web.request.json) and [the proposed response](../shared/examples/web.success.json). Decide whether the Transformer should emit the nested `specification` object. Transport fields such as status and warnings belong to the inference wrapper. Keep source-code examples in the dataset.
2. Compare the [mobile request](../shared/examples/mobile.request.json) with the [unsupported example](../shared/examples/mobile.error.json). The latter describes this draft's current limits. React Native mobile generation is required later. Agree on screen IDs, navigation, forms, device capabilities and API bindings with Track A before freezing training targets. Combined web and mobile output is undecided.
3. If Track A returns code directly, pause specification-based generation design and agree on a separate versioned file manifest with safe relative paths, media types, size limits and integrity checks. Never interpret code as a specification.
4. Record partner agreement, supervisor direction, model version, sample coverage and unresolved questions in the [decision log](decisions.md). No response or example counts as agreement.

## Proposed boundary

A possible future method is POST `/v1/inference/specification`. No endpoint, host, provider, transport or credential is approved. The initial adapter would consume offline examples only. Never call this service from the browser.

The [JSON Schema](../shared/schemas/inference.schema.json) uses Draft 7. Its root accepts one request, success or structured error. Use the named definition appropriate to the direction, then apply the cross-field checks below. The `$schema` identifier declares a dialect only. Resolve all references locally.

| Definition | Meaning |
| --- | --- |
| request | Version, trimmed requirements up to 4000 characters, platform and stack. Pair web with mern and mobile with react_native. |
| success | Matching version, success status, specification and bounded warnings. Do not put runtime metadata in the training target. |
| specification | Narrow web task-management example. Lists features, UI bindings, entities, API operations, authentication, validation and required tests. Controlled identifiers carry no executable templates, filesystem paths or scripts. |
| error | Code, sanitized display message and opaque request_id. No specifications, secrets or raw diagnostics. |

This draft uses a closed set of tokens. `User` and `Task` have implicit identifiers and timestamps. Credential hashing belongs to the generated backend. Password inputs are never database fields in the public schema. `ownerId` is a server-only reference to User. Paths in the task example refer to the generated app, separate from AutoCode's project API.

## Additional semantic checks

- Match request and response versions and platforms. Reject unknown capabilities explicitly. Reject blank trimmed requirements. A mobile request is structurally expressible but cannot yield a web result.
- Require unique entity, field, screen and operation identifiers. Require the exact User and Task fields, types, constraints and relationship in the positive example. Require a title bound of 120 at both schema and form level.
- Match each operation to its method, path, inputs and authorization. Resolve every UI binding to a declared operation. Never accept ownerId from an editable form. Require owner authorization for every task operation and a cross-account denial test.
- Treat unknown versions, malformed output, provider unavailability and timeouts as explicit failures. Preserve mock versus real provenance in the platform job record. A warning cannot silently remove a requirement.

## Fixture expectations

| File | Structural expectation | Meaning |
| --- | --- | --- |
| [web.request.json](../shared/examples/web.request.json) | Accept request | Supported pair |
| [web.success.json](../shared/examples/web.success.json) | Accept success | Coherent candidate for review |
| [mobile.request.json](../shared/examples/mobile.request.json) | Accept request | Recognized target, execution deferred |
| [mobile.error.json](../shared/examples/mobile.error.json) | Accept error | Explicit unsupported capability |
| [invalid.version.json](../shared/examples/invalid.version.json) | Reject request | Unknown schema version |
| [invalid.extra.json](../shared/examples/invalid.extra.json) | Reject request | Unrecognized option |
| [invalid.pair.json](../shared/examples/invalid.pair.json) | Accept request structurally | Reject mismatched stack and platform semantically |

These are human-authored illustrative fixtures, with no prediction, build or runtime validation implied. A production validator and mock adapter belong to later phases.
