# Phase 00 — Discovery and architecture

**Status: PARTIAL** · 2026-12-12 · User review and partner agreement pending

## Objective and scope

Define the proposed first generated app, platform architecture, UI direction, API and model handoff. Preserve the distinction between the React web platform and generated React Native apps. The user's “i approve” authorized the Phase 00 proposal only, recorded as [D01](decisions.md). It does not signify acceptance of these drafts.

## Changes and evidence

Added 18 files. No existing file was changed or removed.

| Area | Files added |
| --- | --- |
| Process | [AGENTS.md](AGENTS.md), [decision log](decisions.md), [progress](progress.md), this report at `docs/phase-00.md` |
| Design and architecture | [Architecture](architecture.md), [design system](design-system.md), [API contract](api-contract.md), [threat model](threat-model.md), [Git workflow](git-workflow.md) |
| Model handoff | [Inference review](inference.md), [Draft 7 schema](../shared/schemas/inference.schema.json) |
| Offline examples under `shared/examples/` | `web.request.json`, `web.success.json`, `mobile.request.json`, `mobile.error.json`, `invalid.version.json`, `invalid.extra.json`, `invalid.pair.json` |

The first proposed generated app supports task CRUD and account isolation. The API, stage transitions and data model are drafts. The schema covers a deliberately narrow web example. It does not define the full product or commit Track A to a training format.

**Connections.** No operational connection proposed for approval, approved or implemented. Route names and the inference method are written examples only. No host, transport, auth binding, runtime service or download was configured. No Git initialization, app scaffolding, dependency installation or generated execution occurred.

**UI evidence.** No UI routes or components implemented. No screenshots. The supplied written brief was used because source screenshots were absent.

## Commands and outcomes

- PowerShell `Get-ChildItem -Force`, `rg --files`, `Get-Content`, `Select-String`, `Get-FileHash` and local command discovery confirmed the two briefs and design skill. There was no SRS, application, prior report or project instruction file. The provided briefs now use the names `Plan.md` and `design.md`.
- `git status --short` returned “not a git repository”. This is the discovery baseline. Git initialization was outside scope.
- Version checks found Windows build 19045, PowerShell 5.1, Git 2.49.0, Node 22.15.1 and Python 3.14.5. `python --version` worked even though `py -0p` reported no registered Python. Docker, mongod and adb were not found on PATH.
- The earlier `npm.cmd --version` probe failed with EPERM resolving the user directory. Installed package metadata reports 10.9.2. Package installation and npm usability are unverified. Resolve this before depending on npm for Phase 01.
- Built-in Python module discovery and local checks for JSON Schema tools found no available `jsonschema`, `fastjsonschema`, `jsonschema_rs`, `ajv` or `Test-Json` in the checked environment. No additional dependencies were obtained.
- Offline verification used PowerShell with `python -B -` and standard-library assertions. See the reproducible checks below.

## Acceptance evidence

| Check | Expected | Actual | Result |
| --- | --- | --- | --- |
| JSON and sample structure | Parse schema and seven examples. Accept four valid envelopes and reject three invalid use cases. | Parsed eight files. Two structural rejects, one semantic reject and four accepted envelopes including the structured mobile error. | PASS |
| Missing platform and excessive input | Reject both | Both rejected in memory | PASS |
| Web example consistency | Resolve eight operations, five owned task operations, title length and User reference | All checks passed including no client owner field | PASS |
| API inventory | Same method and path set as Plan.md | 16 matching pairs | PASS |
| Visual brief | Preserve seven colors and check four text pairs against 4.5 to 1 | Forest on lime 9.45, forest on pale green 12.19, charcoal on white 9.37, obsidian on white 19.23 | PASS |
| File integrity and links | Original files unchanged, no application directories, local links resolve | Original SHA-256 hashes match and all local links resolve after report creation | PASS |
| Full independent JSON Schema validation | Validate the dialect and documents with a standards validator | No validator available. The local checks cover only the subset used in the examples. | NOT RUN |
| Lint, builds, API execution, tests against services and responsive screenshots | Run in authorized implementation phases | Documentation and offline examples only | NOT RUN |

During drafting the first link check found the pending progress document. The initial route-count assertion assumed 15 pairs even though both sets contained 16. Counting each method separately confirmed 16. The final checks use the completed documents and corrected count.

## Phase gates

- [x] Record workspace state, ownership, proposed MVP, data, UI, workflow and threat boundaries.
- [x] Draft the API, model interface, schema and deterministic examples.
- [x] Record React Native as required. No conflicting legacy Kotlin document found. Escalate if supplied.
- [x] Mark model output unresolved, pending partner and supervisor input.
- [x] Preserve original materials and keep the phase offline.
- [ ] User accepts the proposed architecture, first generated app and phase report.
- [ ] Track A agrees to the contract or supplies revisions.

## Risks and next phase proposal

The model output decision could change the generator adapter. The draft limits and error vocabulary need joint review. Security controls are proposals. No feasibility claim is made for isolation, real inference, mobile builds or deployment.

After review and partner agreement, propose **Phase 01** for separate React and Express foundations, ignore rules, sanitized environment examples, lockfiles, lint, formatting, offline tests and an in-process health handler. First resolve npm availability with read-only diagnostics. Present exact package versions, installation commands, sources and any necessary binding as separate approval requests before use. Candidates include React, Vite, Express and test tooling. Verify clean installation, client production build, server unit tests and secret exclusions. Keep browser, server, database and model disconnected. No Phase 01 action has been taken.

## Reproduction

From the project root in PowerShell, run the following read-only check with Python 3. It prints the fixture decisions, checks the original inputs and reports local link, palette and route results. The file locations below follow the current layout. The original absence of application folders was a one-time discovery check. Its historical result remains in the table above.

<details>
<summary>Expand the offline checks</summary>

```powershell
@'
from pathlib import Path
import json, re
def read(p):
    return Path(p).read_text(encoding="utf-8")
s = json.loads(read("shared/schemas/inference.schema.json"))
samples = {p.stem: json.loads(read(p)) for p in Path("shared/examples").glob("*.json")}
def matches(rule, x):
    if "$ref" in rule:
        return matches(s["definitions"][rule["$ref"].split("/")[-1]], x)
    if "oneOf" in rule:
        return sum(matches(r,x) for r in rule["oneOf"]) == 1
    if "const" in rule:
        return type(x) is type(rule["const"]) and x == rule["const"]
    if rule["type"] == "object":
        props = rule["properties"]
        return (isinstance(x,dict) and rule["additionalProperties"] is False
                and set(rule["required"]) <= x.keys() <= props.keys()
                and all(matches(props[k],v) for k,v in x.items()))
    if rule["type"] == "array":
        return (isinstance(x,list) and rule["minItems"] <= len(x) <= rule["maxItems"]
                and len(set(json.dumps(y,sort_keys=True) for y in x)) == len(x)
                and all(matches(rule["items"],y) for y in x))
    assert rule["type"] == "string"
    return (isinstance(x,str) and rule.get("minLength",0) <= len(x) <= rule.get("maxLength",4000)
            and x in rule.get("enum",[x]))
assert len(samples) == 7
for name, x in sorted(samples.items()):
    valid = matches(s,x)
    assert valid == (name not in ["invalid.version","invalid.extra"]), name
    if valid and "requirements" in x:
        valid = bool(x["requirements"].strip()) and (x["platform"], x["stack"]) in [
            ("web","mern"), ("mobile","react_native")]
    assert valid == (not name.startswith("invalid.")), name
    print("PASS", name, "accepted" if valid else "rejected")
w = samples["web.request"]
assert not matches(s,dict(w,requirements="x"*4001))
assert not matches(s,{k:v for k,v in w.items() if k != "platform"})
result = samples["web.success"]
spec = result["specification"]
assert w["schema_version"] == result["schema_version"] and w["platform"] == spec["platform"]
ops = {o["id"]:o for o in spec["api_specifications"]}
assert len(ops) == 8 and {b for p in spec["ui_components"] for b in p["bindings"]} == ops.keys()
assert all("ownerId" not in p["form_fields"] for p in spec["ui_components"])
tasks = [o for o in ops.values() if o["path"].startswith("/tasks")]
assert len(tasks) == 5 and all(o["authorization"] == "owner" and "ownerId" not in o["inputs"] for o in tasks)
assert {(o["method"],o["path"]) for o in tasks} == {("POST","/tasks"),("GET","/tasks"),
    ("GET","/tasks/:id"),("PATCH","/tasks/:id"),("DELETE","/tasks/:id")}
entities = {e["entity"]:{f["name"]:f for f in e["fields"]} for e in spec["database_schemas"]}
assert entities["Task"]["ownerId"]["references"] == "User" and entities["User"]["email"]["unique"]
assert entities["Task"]["title"]["max_length"] == spec["validation_rules"]["title_max_length"] == 120
assert "deny_cross_account" in spec["test_expectations"]
print("PASS limits, missing platform, bindings, task operations, ownership, title")
for path in Path("docs").glob("*.md"):
    for target in re.findall(r"\]\(([^)]+)\)",read(path)):
        assert (path.parent / target).is_file(), (path,target)
print("PASS local document links")
from pathlib import Path
import re,hashlib
def read(p):
    return Path(p).read_text(encoding="utf-8")
colors = set(re.findall(r"#[a-f0-9]{6}",read("docs/design.md").lower()))
assert colors == set(re.findall(r"#[a-f0-9]{6}",read("docs/design-system.md").lower()))
def lum(hexcolor):
    r,g,b=bytes.fromhex(hexcolor[1:])
    def f(x):
        x/=255
        return x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4
    return sum(f(x)*m for x,m in zip([r,g,b],[0.2126,0.7152,0.0722]))
for fg,bg in [("#163300","#9fe870"),("#163300","#e2f6d5"),("#454745","#ffffff"),("#0e0f0c","#ffffff")]:
    ratio=(lum(bg)+0.05)/(lum(fg)+0.05)
    print(fg,bg,round(ratio,2))
    assert ratio>=4.5
def routes(p):
    return {(method,path) for methods,path in re.findall(r"^\|? *((?:GET|POST|PATCH|DELETE)(?:, (?:GET|PATCH|DELETE))*) +`?(/api/[\w/:]+)",read(p),re.M) for method in methods.split(", ")}
expected=routes("docs/Plan.md")
actual=routes("docs/api-contract.md")
assert expected == actual and len(expected)==16,(expected-actual,actual-expected,len(expected))
print("PASS",len(actual),"method/path pairs and",len(colors),"colors")
for path,sha in [("docs/Plan.md","7F7976A5084B18A62054FCDD19BAC1078F2B26440F291F942655ED1DE6350AA5"),("docs/design.md","E847704A3EA7F23B52A81450AAD960AF167E9295DFEB29432AE8AC37BB08B541"),("skills-lock.json","8178F1C8B72B7EE501FD68857CEC93268296E67AC3DB7655AF061775BC253AF2")]:
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest().upper()==sha
# The original Phase 00 workspace had no application folders.
print("PASS original file hashes")
'@ | python -B -
```

</details>

**STOP — Awaiting user approval.**
