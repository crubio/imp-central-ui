# imp central UI Redesign (v2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the imp central UI a deliberate "fleet instrument panel" visual identity — a design-token system, a two-voice (human sans / machine mono) type system, and an accessibility floor — across the 8 existing screens, without changing the information architecture.

**Architecture:** A single token layer at the top of `src/index.css` (color ramp, type scale, spacing) replaces the current opacity-as-hierarchy and ad-hoc font sizes. A small set of shared React primitives (`Button`, `Badge`, `StatusDot`, `CopyButton`, `PageHeader`, `DataTable`, `Modal`) plus a `utils/format.ts` absorb the inline-style sprawl. Each screen is then reskinned to consume tokens + primitives. A closing pass hardens accessibility.

**Tech Stack:** React 19, Vite 8, TypeScript 7, React Router v8, TanStack Query v5, webTUI CSS, CodeMirror 6. Fonts via `@fontsource/space-grotesk` and `@fontsource/ibm-plex-mono`.

**Spec:** `.docs/ui-plan-v1.md` — section "UI Redesign Pass (v2) — Proposal" (approved). The rest of that doc is the v1 IA spec, which this plan must not alter.

## Global Constraints

- **Stay on webTUI + plain CSS.** Never add an external UI component library. (project skill)
- **All custom CSS lives in `src/index.css`.** No CSS modules, no `<style>` blocks, no new `.css` files. (project skill)
- **Dark theme only** (`data-webtui-theme="dark"`), preserved.
- **No test framework exists in this project.** Verification for every task is: `npm run build` (runs `tsc -b && vite build`) passes, `npm run lint` (oxlint) passes, and a stated visual check in the running dev server (`npm run dev`). Do not introduce a test runner.
- **webTUI custom attributes** (`box-=""`, `size-="small"`) typecheck directly under this project's toolchain (TypeScript 7.0.2 + `@types/react` 19.3.3). Do **NOT** add `// @ts-expect-error webTUI` — such a suppression is now itself a build error (`TS2578: Unused '@ts-expect-error' directive`). (Supersedes the stale guidance in `.claude/skills/imp-central-ui.md`; baseline greened in Task 0.)
- **Type-only imports:** `verbatimModuleSyntax` is on — import types with `import type { … }`.
- **Vocabulary is fixed by v1:** "Projects" not "Products", "Deploy" not "Promote", "Pin/Rollback" not "flag/revert". Do not reword these.
- **Zone colors are unchanged** from v1: dev `#4fc3f7`, test `#ffb74d`, prod `#81c784`, dut `#9e9e9e`. Keep the `zoneClass`/`zoneLabel` helpers and the `.zone-*` class names.
- **Brand accent** is `#21abd4`, reserved for primary actions, active nav, and live indicators only.
- **Typefaces (decided):** Space Grotesk for human/chrome text (default `body`), IBM Plex Mono for machine-owned strings (IDs, SHAs, MAC, agent URLs, logs, code, env-var keys/values).
- **Every UUID shown** is truncated to 8 chars, labelled, and copyable. **No icon-only controls** — a glyph needs an adjacent word or an `aria-label`. (project skill / v1)
- **Hierarchy via color tokens, never `opacity`.** Removing `opacity`-for-emphasis is in scope everywhere a task touches a file.

## Review Focus

Inputs and conditions the spec implies but that no happy-path screen work exercises; each is pinned to a task's visual-verification step.

- **Zero / empty account** — no projects, a project with no groups, a group with no devices, a group with no deployment: each screen shows its empty state, and the dashboard signal strip reads `0 online / 0 offline` with no attention line, never a crash or `NaN`. (Task 3 verify; Tasks 4,6,7 verify.)
- **Unassigned / orphaned device** — a device whose `relationships.devicegroup` or `product` is null still renders in Fleet with an "Unassigned" label and is excluded from per-project counts rather than throwing. (Task 3 verify, Task 7 verify.)
- **Missing optional fields** — device with no `name`/`agent_url`/`mac_address`, deployment with no `sha`/`description`/`tags`: fields fall back (truncated id, "—") and never render "undefined". (Tasks 6,7 verify.)
- **Keyboard + screen reader on interactive surfaces** — dashboard project card (currently interactive-nested), every modal (Esc, focus trap, focus restore), and the logs connection-state change are reachable by keyboard and announced. (Task 2 modal verify; Task 3 card verify; Task 10 sweep.)
- **Reduced motion & contrast** — with `prefers-reduced-motion: reduce` no non-essential transition plays; every text/background token pair meets WCAG AA (≥ 4.5:1 body, ≥ 3:1 large). (Task 1 sets tokens; Task 10 validates both.)

---

### Task 0: Green the baseline (pre-flight)

The committed v1 code does not compile against the installed toolchain: ~28 `TS2578 Unused
'@ts-expect-error' directive` errors (webTUI attributes now typecheck without suppression) and one
`TS1484` in `Login.tsx` (`FormEvent` needs a type-only import). The redesign's per-task gate is
`npm run build`, so the baseline must be green first.

**Files:**
- Modify: `src/components/Navbar.tsx`, `src/pages/Dashboard.tsx`, `src/pages/ProductDetail.tsx`,
  `src/pages/DeviceGroupDetail.tsx`, `src/pages/DeploymentHistory.tsx`, `src/pages/Editor.tsx`,
  `src/pages/Fleet.tsx`, `src/pages/Logs.tsx`, `src/pages/Login.tsx` (remove every
  `// @ts-expect-error webTUI` line; keep the `box-`/`size-` attributes themselves).
- Modify: `src/pages/Login.tsx:1` — change `import { FormEvent, useState }` to
  `import { useState }` plus `import type { FormEvent }`.

- [ ] **Step 1:** Remove all `// @ts-expect-error webTUI` (and any `// @ts-expect-error webTUI attribute`) comment lines across the listed files. Do not change the JSX attributes below them.
- [ ] **Step 2:** Fix the `Login.tsx` import to use a type-only import for `FormEvent`.
- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0, no `TS2578`/`TS1484`.
- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "fix(ui): green the baseline for current toolchain"
```

---

### Task 1: Foundation — fonts, tokens, base typography, focus ring

**Files:**
- Modify: `package.json` (add two `@fontsource` deps)
- Modify: `src/main.tsx` (import font CSS)
- Modify: `src/index.css:1-20` (replace `:root` + `body`)
- Modify: `index.html:7` (page `<title>`)

**Interfaces:**
- Produces: CSS custom properties available app-wide. Color: `--bg-0 --bg-1 --bg-2 --line --fg-2 --fg-1 --fg-0 --accent --accent-dim --ok --warn --down --err` and existing `--zone-dev --zone-test --zone-prod --zone-dut` (+ `*-muted`). Type: `--font-sans --font-mono` and scale `--t-xs --t-sm --t-base --t-md --t-lg --t-xl`. Space: `--sp-1 … --sp-6`. Later tasks reference these names exactly.

- [ ] **Step 1: Add font dependencies**

```bash
npm install @fontsource/space-grotesk @fontsource/ibm-plex-mono
```

- [ ] **Step 2: Import fonts in `src/main.tsx`**

Add at top, before the app render: import `@fontsource/space-grotesk/400.css`, `/500.css`, `/700.css` and `@fontsource/ibm-plex-mono/400.css`, `/500.css`.

- [ ] **Step 3: Replace the `:root` block and set base typography in `src/index.css`**

Define every token listed in Interfaces with the values from the spec's "Design tokens" section (neutral ramp, accent, status, zone colors carried over verbatim, type scale, spacing). Then:
- `body { margin: 0; background: var(--bg-0); color: var(--fg-1); font-family: var(--font-sans); font-size: var(--t-base); }`
- Add a `.mono { font-family: var(--font-mono); }` utility.
- Add a global focus ring: `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }`
- Keep `#root` flex-column rule.

- [ ] **Step 4: Set the document title in `index.html`**

Change `<title>` to `imp central`.

- [ ] **Step 5: Verify build and lint**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 6: Visual check**

Run `npm run dev`, open the app. Expected: body text renders in Space Grotesk; page background is `--bg-0`; tabbing shows a cyan focus ring. No layout breakage.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json src/main.tsx src/index.css index.html
git commit -m "feat(ui): add font + design-token foundation"
```

---

### Task 2: Shared primitives and format utilities

**Files:**
- Create: `src/utils/format.ts`
- Create: `src/components/Button.tsx`
- Create: `src/components/Badge.tsx`
- Create: `src/components/StatusDot.tsx`
- Create: `src/components/CopyButton.tsx`
- Create: `src/components/PageHeader.tsx`
- Create: `src/components/Modal.tsx`
- Create: `src/components/DataTable.tsx`
- Modify: `src/index.css` (append classes these components use)

**Interfaces:**
- Produces:
  - `format.ts`: `truncateId(id: string): string` (first 8 chars); `sha8(d: { attributes: { sha?: string }, id: string }): string` (sha ?? id, first 8); `formatDateTime(iso: string): string` (locale string).
  - `Button`: wraps the webTUI `box-`/`size-` button. Props `{ variant?: 'default' | 'primary' | 'danger'; size?: 'small' | 'normal'; children; ...buttonHTMLAttributes }`. `primary` uses `--accent`; `danger` uses `--err`. Always renders a text child (no icon-only).
  - `Badge`: `{ tone: 'dev'|'test'|'prod'|'dut'|'ok'|'warn'|'current'|'floor'|'pinned'; children }` → bordered pill colored from the matching token; **no `text-transform`**.
  - `StatusDot`: `{ online: boolean; withLabel?: boolean }` → dot using `--ok` (online) / `--down` (offline); optional "Online"/"Offline" text.
  - `CopyButton`: `{ value: string; label?: string }` → copies to clipboard, shows a transient "Copied" state, has an `aria-label`.
  - `PageHeader`: `{ title: string; eyebrow?: ReactNode; meta?: ReactNode; actions?: ReactNode }` → the `.page-header` row; title in `--t-lg`, eyebrow/meta in `--fg-2` (color, not opacity), no caps.
  - `Modal`: `{ title: string; onClose: () => void; children }` → overlay + dialog with `role="dialog"`, `aria-modal`, labelled title, Esc-to-close, focus trap, focus restore on close, scrim click closes.
  - `DataTable`: generic `{ columns: { key: string; header: string; width?: string }[]; rows: T[]; renderCell: (row: T, key: string) => ReactNode; getRowKey: (row: T) => string; empty: ReactNode }` → one `<table>` with consistent `.th`/`.td`, header styled via class (not inline, not caps).

- [ ] **Step 1: Implement `src/utils/format.ts`** with the three functions above.

- [ ] **Step 2: Implement the seven components** in `src/components/`, each consuming only tokens from Task 1. Supporting CSS classes go in `src/index.css` (e.g. `.btn`, `.btn--primary`, `.btn--danger`, `.badge` retuned to tokens with caps removed, `.page-header` kept, `.data-table th/td`). Reuse existing class names where they already exist; strip `text-transform: uppercase` and any `opacity:`-for-emphasis from those rules.

- [ ] **Step 3: Adopt `Modal` + `Button` + `PageHeader` in the two creation modals and page headers that already exist**, to prove the primitives: `src/pages/Dashboard.tsx` (`CreateProjectModal`, header) and `src/pages/ProductDetail.tsx` (`CreateGroupModal`, header). Replace the hand-rolled `.modal-overlay`/close-button markup and inline-styled `<h1>`/button with the primitives. Do not change the forms' fields or copy.

- [ ] **Step 4: Verify build and lint**

Run: `npm run build && npm run lint`
Expected: both exit 0 (no unused-import or type errors).

- [ ] **Step 5: Visual + keyboard check**

Run `npm run dev`. Open "New project" and "New group" modals. Expected: focus moves into the dialog on open; `Tab` stays trapped inside; `Esc` and scrim-click close it; focus returns to the trigger button; title is announced as a dialog. Buttons render with the new styles; primary action uses the accent.

- [ ] **Step 6: Commit**

```bash
git add src/utils/format.ts src/components/ src/index.css src/pages/Dashboard.tsx src/pages/ProductDetail.tsx
git commit -m "feat(ui): add shared primitives and adopt in modals"
```

---

### Task 3: Dashboard — fleet-signal strip and reworked project card

**Files:**
- Modify: `src/pages/Dashboard.tsx`
- Modify: `src/index.css` (append `.signal-strip`, `.project-card` rules)

**Interfaces:**
- Consumes: `useProducts`, `useDeviceGroups`, and newly `useDevices()` (all devices); `StatusDot`, `Badge`, `Button`, `PageHeader`, `truncateId` from Tasks 1–2.
- Produces: no exported API; internal `ProjectCard` is restructured so it is not interactive-nested.

- [ ] **Step 1: Add the fleet-signal strip** above the project grid. Compute across all devices: `onlineCount = devices.filter(d => d.attributes.device_online).length`, `offlineCount = devices.length - onlineCount`, and `groupsNoDeploy = groups.filter(g => !g.relationships?.current_deployment?.data).length`. Render a left-aligned text readout: label "FLEET" (sans, `--fg-2`, **not caps-tracked** — use weight/color), then `●`/`StatusDot` + "N online", "N offline", a hairline rule, then an attention line "`N` groups have no deployment" shown **only when `groupsNoDeploy > 0`**. Online/offline only (no "stale").

- [ ] **Step 2: Rework `ProjectCard`** to fix the nested-interactive bug: the card is a single link/`<a>` region to `/products/:id`; the per-group zone chips become plain non-interactive `Badge`s (group drill-down lives on the project page, not nested buttons inside a card-button). Replace the middle-dot meta string with discrete labelled fields: group count, and `StatusDot` online/offline counts for that project's devices (join devices → `d.relationships.product.data.id === product.id`, tolerating null). Keep the "`N` groups with no deployment" inline notice but color it with `--warn` tokens, not ad-hoc hex.

- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 4: Visual + edge check**

Run `npm run dev`. Expected: signal strip reads real online/offline totals; attention line hidden when all groups have deployments. Check the empty account (no products) still shows "Create your first project". Check a project whose devices include an unassigned/null-product device — counts don't `NaN` and the device is simply not attributed. Card is a single Tab stop reaching the project; no button-inside-button.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Dashboard.tsx src/index.css
git commit -m "feat(ui): dashboard fleet-signal strip and accessible project card"
```

---

### Task 4: Project detail + Group detail reskin

**Files:**
- Modify: `src/pages/ProductDetail.tsx`
- Modify: `src/pages/DeviceGroupDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `Badge`, `StatusDot`, `DataTable`, `Button`, `truncateId` from Tasks 1–2. (`CreateGroupModal` already moved to the `Modal` primitive in Task 2.)

- [ ] **Step 1: ProductDetail** — replace the inline-styled header with `PageHeader` (title + monospace truncated id as `meta` via `.mono`, description as human sans); the group grid keeps zone cards but the "· deployment active" dim-text becomes a `Badge tone="ok"` chip ("deployed") shown when `current_deployment` exists. Remove `opacity`-for-emphasis.

- [ ] **Step 2: DeviceGroupDetail** — header via `PageHeader` with the zone `Badge` as eyebrow; the current-deployment banner becomes a labelled readout (label in `--fg-2`, SHA in `.mono`); the device list uses `DataTable` (columns: Name, ID, Status via `StatusDot`, MAC, Actions); the env-vars section header loses the caps/opacity treatment (weight + color + `▸/▾`). Keep the `EnvVarsEditor` logic and its "take effect after restart/deploy" copy unchanged; its key/value inputs use `.mono`.

- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 4: Visual + edge check**

Run `npm run dev`. Expected: group with a deployment shows the "deployed" chip; group with none shows no chip; a group with zero devices shows the empty state; a device with no name shows truncated id, no "undefined"; env-vars section expands/collapses and saves.

- [ ] **Step 5: Commit**

```bash
git add src/pages/ProductDetail.tsx src/pages/DeviceGroupDetail.tsx
git commit -m "feat(ui): reskin project and group detail pages"
```

---

### Task 5: Editor reskin

**Files:**
- Modify: `src/pages/Editor.tsx`
- Modify: `src/components/CodeEditor.tsx`

**Interfaces:**
- Consumes: `Button` (variant `primary`) from Task 2.

- [ ] **Step 1: Editor toolbar** — the **Deploy** button becomes `Button variant="primary"` (anchored with `--accent`). Replace the jittering inline toolbar status text with a stable fixed-width region for the last-deploy SHA ("View history" link) and deploy errors (`--err`), so the toolbar does not reflow between states. Description input uses `.form-input`. Keep all behavior and the exact "Deploy"/"Deploying…" labels.

- [ ] **Step 2: CodeEditor label** — replace the caps/opacity pane label (`textTransform: uppercase`, `opacity: 0.5`) with weight + `--fg-2` color; border uses `--line`.

- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 4: Visual check**

Run `npm run dev`, open a group's editor. Expected: split panes intact; Deploy button is the single accent element; deploying and post-deploy SHA states do not shift the toolbar layout; pane labels legible without being caps.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Editor.tsx src/components/CodeEditor.tsx
git commit -m "feat(ui): reskin editor toolbar and pane labels"
```

---

### Task 6: Deployment history reskin

**Files:**
- Modify: `src/pages/DeploymentHistory.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `DataTable`, `Badge`, `Button`, `sha8`, `formatDateTime` from Tasks 1–2.

- [ ] **Step 1:** Replace the hand-rolled table with `DataTable` (columns: SHA via `.mono`, Date via `formatDateTime`, Description, Tags, Status, Actions). The `current` / `floor` / `pinned` badges become `Badge tone="current|floor|pinned"` drawing from the status/zone tokens so their meaning is consistent app-wide. Current-row highlight uses an `--accent`-tinted background token, not inline rgba. Keep Pin/Unpin/Rollback/Delete logic, the confirm-swap, and the disabled-reason text ("Current"/"Pinned") exactly. Remove `opacity`-for-emphasis; empty/missing description → "—".

- [ ] **Step 2: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 3: Visual + edge check**

Run `npm run dev`. Expected: a deployment with no `sha` falls back to truncated id; no tags → empty tags cell (no crash); current deployment is highlighted and its Delete shows the "Current" reason; a pinned deployment shows the "Pinned" reason until unpinned.

- [ ] **Step 4: Commit**

```bash
git add src/pages/DeploymentHistory.tsx
git commit -m "feat(ui): reskin deployment history with shared table and badges"
```

---

### Task 7: Fleet reskin

**Files:**
- Modify: `src/pages/Fleet.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `DataTable`, `StatusDot`, `CopyButton`, `Button`, `truncateId` from Tasks 1–2. (Removes the local `truncateId`/`CopyButton` definitions in favor of the shared ones.)

- [ ] **Step 1:** Rebuild the device table with `DataTable` (columns: Name via inline-rename, Device ID via `.mono` + `CopyButton`, Agent — keep the external link but give it a word + `aria-label` not a bare `↗`, Group link, Project link, Status via `StatusDot withLabel`, Actions). Replace the local `truncateId`/`CopyButton` with imports. Keep the filter `<select>`s and their options but restyle inputs via `.form-input`; keep inline rename and the Restart/Logs/Delete-confirm behavior. Status column uses `--ok`/`--down`, not the Material green dot. Remove `opacity`-for-emphasis.

- [ ] **Step 2: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 3: Visual + edge check**

Run `npm run dev`, open Devices. Expected: an unassigned device shows "Unassigned" (group) and "—" (project) and still renders; a device with no agent_url shows "—"; copy buttons announce via `aria-label`; filters still narrow the list; delete still needs confirm.

- [ ] **Step 4: Commit**

```bash
git add src/pages/Fleet.tsx
git commit -m "feat(ui): reskin fleet device table"
```

---

### Task 8: Logs reskin

**Files:**
- Modify: `src/pages/Logs.tsx`
- Modify: `src/index.css` (append `.log-*` rules if needed)

**Interfaces:**
- Consumes: `Button`, `StatusDot`, `truncateId` from Tasks 1–2.

- [ ] **Step 1:** Rename the page title "Live Logs" → **"Logs"** to match the nav label (vocabulary consistency). Move the hardcoded `DEVICE_COLORS` array to read from a defined token set (CSS vars `--log-1 … --log-5` added in `index.css`, read via `getComputedStyle` or kept as a documented constant that mirrors the tokens — keep it a single source). Connection-state pill uses `--ok`/`--warn`/`--down` tokens and is wrapped in an `aria-live="polite"` region so "Connected/Disconnected" is announced. Device chips, filter input, and buttons adopt tokens + `.form-input` + `Button`. Keep all SSE/stream logic, the 5-device cap, add/remove/restart, auto-scroll, and filter behavior unchanged.

- [ ] **Step 2: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 3: Visual check**

Run `npm run dev`, open Logs. Expected: title reads "Logs"; connection pill reflects state and is announced; per-device chip colors come from the token set; adding a 6th device drops the oldest; filter narrows lines; empty state prompts to add a device.

- [ ] **Step 4: Commit**

```bash
git add src/pages/Logs.tsx src/index.css
git commit -m "feat(ui): reskin logs page and align title to nav"
```

---

### Task 9: Login + Navbar reskin

**Files:**
- Modify: `src/pages/Login.tsx`
- Modify: `src/components/Navbar.tsx`

**Interfaces:**
- Consumes: `Button` from Task 2.

- [ ] **Step 1: Login** — adopt tokens as the reference implementation: brand lockup in `--accent`, field labels in sentence case ("Username or email", "Password", "One-time password") instead of the current lowercase, inputs via `.form-input`, errors via `--err`, submit as `Button variant="primary"`. Keep the credentials/OTP two-step flow and all auth logic unchanged.

- [ ] **Step 2: Navbar** — active link uses `--accent` (not opacity); inactive links use `--fg-2`; brand lockup consistent with login; username in `--fg-2`; "logout" → `Button` labelled "Log out". Chrome must not change shape between pages (it already doesn't — preserve that).

- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 4: Visual check**

Run `npm run dev`. Expected: login renders in the new system; active nav item is accent-highlighted; log out works; nav identical across all routes.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Login.tsx src/components/Navbar.tsx
git commit -m "feat(ui): reskin login and navbar"
```

---

### Task 10: Accessibility + contrast closing sweep

**Files:**
- Modify: `src/index.css` (token value adjustments if contrast fails; reduced-motion block)
- Modify: any screen file where the sweep finds a residual `opacity`-for-emphasis, missing `aria-label`, or unreachable control.

- [ ] **Step 1: Reduced motion** — add a global `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; } }` to `index.css`.

- [ ] **Step 2: Contrast validation** — check each text token against its background (`--fg-1`/`--fg-2`/status colors on `--bg-0`/`--bg-1`) with a contrast tool. Any pair below AA (4.5:1 body, 3:1 large/UI) gets its token value nudged. Record the measured ratios in a comment block at the top of the token section.

- [ ] **Step 3: Residual-tell grep** — search `src/` for `opacity:` used for text emphasis and for `textTransform: 'uppercase'` / `text-transform: uppercase`; convert any remaining instances to color/weight. Confirm no icon-only control lacks a word or `aria-label`.

- [ ] **Step 4: Keyboard pass** — Tab through every screen: focus ring visible everywhere, modals trap+restore focus, the dashboard card and all table actions reachable, no keyboard trap outside modals.

- [ ] **Step 5: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: exit 0.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ui): accessibility and contrast closing sweep"
```

---

## Self-Review

**1. Spec coverage** — Tokens/color ramp/accent (T1); type scale + two-voice fonts (T1, applied T4–T9 via `.mono`); spacing (T1); shared primitives killing inline-style sprawl (T2); signal strip signature moment (T3); kill-list items — opacity (all tasks + T10), caps labels (T2 primitives, T4/T5/T8, T10 grep), middle-dot meta (T3), glyph-only affordances (T2 `CopyButton`, T7 agent link), inline styles (T2 + each screen); per-screen notes (T3–T9); a11y floor — contrast (T10), focus ring (T1, T10), modal semantics (T2), nested-interactive card (T3), reduced motion (T10), live regions (T8 logs, T10); build sequence (task order mirrors the spec's suggested sequence). Zone palette kept unchanged per the decision (Global Constraints). No spec requirement left unassigned.

**2. Step scan** — Each code step names the file and the decision (which primitive, which token, which fallback) and leaves the body to the implementer; no step carries invented algorithms. Verification steps name the command and the passing condition.

**3. Type consistency** — Primitive prop names and `format.ts` signatures are defined once in Task 2's Interfaces and referenced by name thereafter (`Badge tone=`, `StatusDot online=`, `DataTable columns/rows/renderCell`, `sha8`, `truncateId`, `formatDateTime`). Token names are fixed in Task 1's Interfaces and reused verbatim.

**4. Review Focus** — Empty-account, orphaned-device, missing-optional-fields, keyboard/SR, and reduced-motion/contrast each map to a named verify step (T3/T4/T6/T7 edge checks; T2/T3/T10 for a11y). Because there is no test runner, these are visual/keyboard verification steps, not asserts — consistent with Global Constraints.

**5. Proportion** — The plan is primarily decisions (which token, which primitive, which fallback, which behavior to preserve) rather than code transcripts; the only code shown is the token/base-CSS and the reduced-motion block, which fix exact values the spec pins. Screen tasks describe deltas, not re-listings of existing components.
