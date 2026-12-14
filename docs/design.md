# AutoCode — Codex UI/UX Implementation Prompt v1.0

## Authority and execution order
Read `AutoCode_Track_B_Codex_Plan_v1.1_React_Native.md` in full **before** applying this design brief. The master plan governs scope, phases, integrations, approvals, testing and reporting. This brief governs visual design only and does not authorize implementation outside the currently approved phase.

**Do not start coding immediately.** First inspect the repository read-only, identify the active phase and existing design implementation, and submit a design implementation proposal for my approval. If the active phase is not a frontend phase, record these requirements for the appropriate later phase rather than advancing the roadmap.

## Product and inspiration
Build the AutoCode web platform as a credible developer-oriented SaaS product for generating and validating full-stack web and React Native applications. The interface must feel like a practical engineering tool, not a generic AI chatbot.

Three supplied design references guide the aesthetic:
1. **Analytics dashboard screenshot:** soft neutral background, narrow persistent left navigation, compact top header, orderly metric summaries, thin trend visualization, dense but legible tables, restrained status indicators, and a supporting right-hand panel. Adapt its *visual grammar*, not its marketing/analytics content.
2. **SPADE landing page screenshot:** simple wordmark and compact top navigation, generous margins, pale green hero surface, bold centered headline, one purposeful illustration and a restrained primary CTA. Adapt its layout, not its brand, imagery or copy.
3. **Wise style reference supplied by user:** forest ink `#163300`, lime accent `#9fe870`, pale green `#e2f6d5`, fog `#e8ebe6`, white `#ffffff`, charcoal `#454745`, obsidian `#0e0f0c`; 4px spacing system; Inter UI type; rounded pills for CTAs and tags; approximately 10px radii for cards and inputs. Do not copy Wise branding, logo, proprietary font or imagery. Use Inter for all typography, including a heavy Inter 800/900 hero where needed.

## Visual direction
- **Theme:** light-first; white and warm off-white surfaces; subtle green tint only where meaningful. Dark mode is optional and must be separately approved if not already in scope.
- **Color:** primary text forest ink/obsidian; secondary text charcoal/slate; surfaces white, fog and pale green; lime used sparingly for primary actions or active states, never lime text on a white background. Use accessible semantic colors for success, warning and failure, not decorative red.
- **Typography:** Inter (fallback system sans); hero 56–76px desktop with tight tracking, responsive down to 36–44px mobile; section headings 28–40px; app page headings 22–28px; body 14–16px; dense tables 13–14px. Avoid massive Wise-like 100px headlines in the application dashboard.
- **Geometry:** 8–12px radius for inputs/cards, 16–24px only for large hero panels; pill-shaped primary and secondary buttons where appropriate; 1px quiet borders, minimal shadows, no glassmorphism or neon glows.
- **Spacing:** 4px base unit; app spacing 8/12/16/24/32px; marketing sections 64–96px; content width around 1200–1280px where applicable.
- **Icons:** one coherent outline icon set; no emoji icons in the product UI.
- **Motion:** minimal and purposeful, 120–200ms transitions; respect `prefers-reduced-motion`.
- **Accessibility:** semantic landmarks, visible keyboard focus, sufficient contrast, labeled inputs, responsive tables, and no color-only status indicators.

## Screens and behavior to design (subject to master-plan phase approval)
### A. Public landing page — SPADE-inspired
- Compact wordmark `AutoCode` on left; concise nav such as Product, How it works, Features, Docs; Sign in and Get started on right (only implement destinations approved in the active phase).
- Spacious pale-green hero panel with strong centered headline such as **“From requirements to working applications.”** Supporting copy accurately describes a staged generation, build and validation workflow; avoid unverified claims such as fully production-ready apps or guaranteed error-free code.
- One purposeful product illustration: preferably a CSS/HTML composition showing a requirement input progressing to a specification, generated files and build result. No generic AI brain, floating robot, random 3D objects or copied SPADE illustration.
- Clear single primary CTA; secondary text link only if meaningful.
- Follow with restrained workflow explanation, supported outputs (MERN web / React Native mobile), validation process and footer. Do not add irrelevant marketing sections.

### B. Auth screens
- Minimal, focused forms with clear labels, errors, disabled/loading states and accessible validation.
- Mock UI only until backend/auth connection is explicitly approved.

### C. Authenticated app shell — dashboard screenshot-inspired
- Left sidebar with wordmark, Dashboard, New project, My projects, Generation history, Settings; show only features supported by the plan/active phase.
- Slim header with breadcrumb/page title, search if functional, and profile area.
- Main area: concise overview metrics based on *actual available data or clearly marked mock values* (e.g., Projects, Completed generations, Running jobs, Failed jobs).
- Main content: Recent projects table/list with name, platform, last updated, generation status and actions. Provide useful empty states, loading skeletons and error states.
- Right-side supporting panel is optional on wide screens only; use for recent activity, job stages or quick help, not irrelevant social-media metrics.
- Dense, tidy information hierarchy; avoid a wall of identical large cards.

### D. New application generator
- Clear project name, natural-language requirements textarea, target platform (Web / React Native Mobile), and supported options.
- Make the main action prominent, with helpful constraints and validation.
- Initially use deterministic mock data; no live AI calls without separate explicit approval.

### E. Generation detail / build progress
- Stepwise progress: Requirement analysis → Specification → Source generation → Build → Tests → Correction → Result.
- Display stage, timestamps, logs, retries and failures honestly; never fabricate success.
- Separate status badges and expandable logs; use monospace only for code/logs.

### F. Generated project workspace
- Open successful projects on **Preview**. Keep **Code**, **Logs** and **Tests** one tab away. Preserve preview state and the selected file when switching tabs.
- Phase 02 uses clearly marked, interactive web and mobile examples. For live delivery, show the actual generated web app in Phase 10 and the React Native app in an approved mobile environment in Phase 12. Provide loading, failure and expiration states.
- Keep the file tree, read-only source, build/test summary and authorized project download together with the corresponding preview.
- Prefer simple resizable or responsive panels; avoid adding a full IDE without approval.

### G. Projects and settings
- Compact sortable/filterable project table if supported, accessible confirmations for destructive actions, useful empty/error states.

## Technical implementation constraints
- Follow the master plan's approved React/Vite/Tailwind/router/component choices; do not replace packages or install a new UI framework without approval.
- Reusable components and design tokens; no hardcoded random colors throughout the app.
- Use deterministic mock fixtures and a clearly isolated mock-data layer during frontend-only work.
- Keep presentation components decoupled from data access; define interfaces for future integration but do **not** connect them yet.
- Do not add frontend-to-backend requests, environment URLs, proxy configuration, auth endpoints, database connections, analytics, external APIs, remote fonts/CDNs, third-party image services or AI calls without explaining the exact connection and receiving my explicit approval.
- Do not modify `ai/` or my partner's model/dataset work.
- React Native is the selected technology for **generated mobile applications**. Do not replace the AutoCode web platform with React Native. Mobile generation belongs to its approved roadmap phase.
- Treat uploaded screenshots as **inspiration**, not assets to reproduce pixel-for-pixel. Do not copy third-party logos, text or illustrations.

## Mandatory approval gate before any connection
Before introducing a connection between any components (frontend ↔ backend, frontend ↔ auth, backend ↔ MongoDB, backend ↔ AI inference, generated mobile app ↔ backend, deployment ↔ hosting), STOP and present:
1. Source and destination components.
2. Exact URL, endpoint, port, environment variable, library or provider proposed.
3. Data exchanged and security implications.
4. Files to create/change.
5. How it will be tested and rolled back.
6. A direct **Approve / Reject / Revise** request.
Do not infer approval from earlier general acceptance of the roadmap.

## Workflow and reporting
For each authorized phase:
1. Inspect existing files and summarize current state.
2. Present a scoped implementation proposal with affected files, design choices, dependencies, risks, tests and any connection approval requests.
3. Wait for explicit approval.
4. Implement **only** the approved scope.
5. Run relevant lint/build/tests and check desktop, tablet and mobile layouts; state honestly what was not run.
6. Write a phase report in the location defined by the master plan, including: phase ID, changes made, file paths, UI routes/components, screenshots if available, tests with pass/fail results, known issues, deviations, connection approvals obtained, and proposed next phase.
7. **STOP.** Do not start another phase until I approve it.

## Initial Codex response required NOW
Do not write code. Respond with:
- Your understanding of the three visual references and how they map to AutoCode.
- A concise proposed design-token table and page inventory.
- Which roadmap phase is active and whether frontend implementation is currently authorized.
- Files you would change *after approval*.
- Any unresolved design choices requiring my decision.
- An explicit request for approval to proceed with the current phase only.
