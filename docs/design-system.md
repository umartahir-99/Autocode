# AutoCode interface guide

Phase 00 design record from [design.md](design.md). All screens below are proposals for later phases. No components, destinations or fonts are installed. The reference descriptions were available, but the screenshots were absent.

## Visual rules

The landing page uses the centered layout and generous margins described in the SPADE reference. The workspace uses the compact navigation, table density and information hierarchy of the analytics reference. Use the supplied Wise-inspired palette with original AutoCode content and illustrations. Avoid third-party branding.

| Role | Value | Use |
| --- | --- | --- |
| Forest ink | `#163300` | Headings, active navigation, text on lime |
| Lime | `#9fe870` | Primary action fill or selected state. Never text on white. |
| Pale green | `#e2f6d5` | Hero and restrained highlights |
| Fog | `#e8ebe6` | Quiet backgrounds and separators |
| White | `#ffffff` | App surface and inputs |
| Charcoal | `#454745` | Secondary text |
| Obsidian | `#0e0f0c` | Dense primary text |
| Typography | Inter, system sans fallback | Hero 800–900 weight. Monospace only for code and logs. Use system fallback until local font availability is approved. |
| Sizes | Desktop hero 56–76px, mobile 36–44px | Section titles 28–40px, app headings 22–28px, body 14–16px, tables 13–14px |
| Rhythm | 4px unit | App gaps 8, 12, 16, 24, 32px. Marketing sections 64–96px. Content width 1200–1280px. |
| Shape | 10px cards and fields, 16–24px hero | Pill buttons and tags, 1px quiet borders, minimal shadows |
| Motion | 120–200ms | Focus and state changes only. Disable nonessential motion with reduced motion enabled. |

Use one outline icon family. Pair each status with words and an icon. Reserve semantic red for failures. Verify contrast for text, input edges and focus indicators separately. Keep light mode as the baseline. Dark mode needs approval.

## Screen inventory and behavior

| Screen | Primary task and reusable elements | Limits and alternate states |
| --- | --- | --- |
| Landing | Compact wordmark and navigation, centered hero, one primary “Get started” action. Illustrate a requirement becoming a specification, files and a test result with HTML and CSS. Follow with workflow, targets, validation and footer. | Use only approved destinations. Distinguish planned mobile support from verified capabilities. No guaranteed success claims. |
| Sign in and Register | Focused form, visible labels, password controls and field feedback | Mark mock sessions, show pending and error states, never submit real credentials during offline work. |
| Dashboard | Persistent narrow sidebar and slim title bar. Show project counts, completed, running and failed jobs, recent projects and optional wide-screen activity. | Compute summaries from the same labeled fixture set as the table. Offer a first project action when empty. |
| My projects | Compact table with name, platform, update time, latest status and actions | Add sorting or filtering only when functional. Distinguish no projects from no matches. Confirm destructive actions. |
| New project | Name, requirement text, supported options, Web and React Native Mobile target selector | Validate empty or oversized input. Explain unavailable targets. Never imply mobile execution before verification. |
| Generation detail | Stage tracker, timestamps, expandable sanitized logs, correction count and failure reason | Show requirement analysis, specification, source generation, build, tests, correction and result. Skip correction when unnecessary. Label simulations. |
| Results | Preview, Code, Logs and Tests tabs with a file tree and read-only source | Provide no-file, failed test and unavailable artifact states. Only offer export when supported and authorized. |
| History and Settings | Reserve navigation for supported features | Hide unavailable sections and inactive controls. No placeholder links, profile edits or decorative search. |

Use shared tokens, app shell, buttons, fields, alerts, status badges, table, empty states, stage tracker, log disclosure and file panels. Keep fixture data outside presentation components. Map `analyzing` to analysis and specification substeps and `correcting` to an actual correction attempt. Use the [job contract](api-contract.md) as the single source of state names.

## Future Phase 02 checks

- At 1440px, check the optional activity panel and readable table density. At 768px, collapse the sidebar and remove the activity panel. At 390px, stack the generator fields and switch between file list and code. Keep overflow within code or table regions.
- Check keyboard order, escape and focus restoration for menus and confirmations, visible focus, landmarks, associated error messages, zoom, reduced motion and screen-reader announcements for stage changes.
- Exercise success, slow loading, empty lists, invalid forms, failed tests, successful correction and terminal failure with deterministic fixtures. Clearly identify the demo throughout. Phase 02 uses interactive examples with no real authentication, requests or execution of generated code. Live web and React Native previews are required later under D22.
- Capture screenshots and record expected versus actual results for each size. Review against the original references if supplied. Request UI approval before moving on.
