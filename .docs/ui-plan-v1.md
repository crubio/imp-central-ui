Abstract:

We are writing a new imp console based on the API spec. We have a user to log in as, previous UI assets and themes and a working device. This release should fix the pain points of the previous UI.

Previous UI: https://impcentral.electricimp.com/

API doc: https://apidoc.electricimp.com/

---

# Design Principles

Distilled from the pain points of the previous UI. Every feature decision should be measured against these.

**1. The editor and logs are the product — make them reachable in one click from anywhere.**
The old UI buried the code editor three levels deep (Devices → group → Code). Nav to the editor and to the log stream must be top-level, always visible.

**2. Use plain English, not domain jargon.**
"Products" means nothing to a new user. "Promote" means nothing to someone who knows git. Use words people already know: project, group, deploy, history, pin, rollback. Where the API term must be shown, add a one-line explanation inline.

**3. Navigation must not change shape between contexts.**
The old IDE replaced the entire LHS menu with a new set of icons. Nav chrome should be stable — the user should never feel teleported.

**4. Never show a UUID without context.**
Every ID shown to the user should be labelled, truncated to 8 chars, and copyable. Bare UUIDs as the primary identifier (old device table) are not acceptable.

**5. Actions must be discoverable without tooltips.**
If a button requires a hover to understand, it needs a visible label. Grayed-out buttons with no explanation are banned. Disabled states must say why.

**6. The dashboard should answer: what do I have and what needs attention?**
The old homepage was a bare product list with no signal. The new dashboard shows online device counts, current deployment status, and any groups with no deployment.

**7. Tables should have one job per column.**
The old Devices table put the agent URL, restart button, and group assignment all in overloaded "Status" and "Manage" columns. Each column should contain exactly one piece of information or one action.

---

# Previous UI Pain Points (Reference)

Kept here verbatim as a checklist to validate design decisions against.

**Homepage:**
- No real dashboard — no signal about what's happening
- "Products" label is meaningless to a new user
- Create button on the far right with no context
- Creating a product produces a UUID box with no onboarding guidance

**LHS Menu:**
- Icon-only nav with no labels — requires memorization
- Account name at top (`crubio`) with a dropdown that goes nowhere
- Menu changes completely when entering the IDE — disorienting

**Collaborators page:**
- Dense tab structure: "Invited to", "Working with", "Roles and Invitations" — unclear what any of these mean
- User sees their own account in "Working with", which is confusing

**Devices page:**
- Titled "Account Development Devices" — unclear scope and meaning
- UUID shown as a clickable cell — user doesn't know it's an agent URL until they click
- Status column and Manage column are both overloaded with multiple data points and actions

**Navigation:**
- No path to the editor or log stream from the main nav
- Must go Devices → group → Code to reach the editor
- IDE has its own completely different menu

**IDE:**
- URL is implementation-specific (`/ide/products/.../devicegroups/.../draft`) — confusing
- Grayed-out toolbar buttons with no labels; tooltip required to discover "Promote"
- "Promote" is not a standard term — prefer GitHub vocabulary (deploy, merge, release)
- Version selector uses a dated dropdown pattern
- IDE settings buried in the top-right of the toolbar
- Agent code and device code split is good ✓
- Devices drawer at the bottom is good ✓

---

# The Plan

## Stack
- React 19 + Vite (TypeScript)
- webTUI CSS (https://webtui.ironclad.sh/) — terminal-style modular CSS, dark theme
- React Router v8 for navigation
- TanStack Query v5 for data fetching / caching
- API base: https://api.electricimp.com/v5
- Dev proxy: Vite strips Origin/Referer headers to bypass the production API's CORS allowlist

## Auth Flow

1. POST /auth with `{ id, password }` using `Content-Type: application/json`
2. Response is flat: `{ access_token, refresh_token }` — not JSON:API
3. If MFA enabled: response has `login_token` → POST /auth again with `{ login_token }` + `X-Electricimp-OTP-Token` header
4. All other API calls use `Content-Type: application/vnd.api+json` + `Authorization: Bearer <token>`
5. On 401 → POST /auth/token with `{ token: refresh_token }` → retry
6. Brand color: `#21abd4`

## App Structure

```
src/
  api/
    client.ts          # fetch wrapper, token storage, refresh logic
    types.ts           # JSON:API type definitions
    auth.ts            # login, loginWithOtp, logout, getMe
    products.ts
    deviceGroups.ts
    devices.ts
    deployments.ts
    logStreams.ts
  hooks/               # TanStack Query hooks
  components/          # Reusable UI
  pages/               # Route-level views
  main.tsx
  App.tsx
  index.css
```

## Navigation

A single persistent top nav bar — never changes shape regardless of where you are.

```
◈ impCentral   |  Projects   Devices   Logs   |   [username]  [logout]
```

- **Projects** — the product/group hierarchy (replaces the old "Products" label)
- **Devices** — global fleet view across all projects
- **Logs** — live log stream, always one click away
- Username shown with account context, not bare username string
- No icon-only items — every nav element has a text label

## Routes

| Path                                    | View                                        |
| --------------------------------------- | ------------------------------------------- |
| /login                                  | Login (+ OTP step if MFA)                   |
| /                                       | Dashboard — project summary + device signal |
| /products/:id                           | Project detail — groups by zone type        |
| /products/:id/groups/:gid               | Group detail — devices + current deployment |
| /products/:id/groups/:gid/editor        | Code editor + deploy                        |
| /products/:id/groups/:gid/history       | Deployment history (not "draft selector")   |
| /devices                                | Fleet — all devices, filterable             |
| /logs                                   | Live log stream                             |

Note: routes use human-readable paths. No `/ide/` prefix, no `/draft` suffix.

## API Resource Map

| Resource     | Full endpoint coverage                                                                 |
| ------------ | -------------------------------------------------------------------------------------- |
| Auth         | login, loginWithOtp, refreshAccessToken, logout                                        |
| Accounts     | get (me)                                                                               |
| Products     | list, get, create, update, delete                                                      |
| DeviceGroups | list, get, create, update, delete, restartDevices, conditionalRestartDevices, addDevices, removeDevices, updateMinSupportedDeployment |
| Devices      | list (w/ filters), get, update (name), delete, restart, conditionalRestart, getLogs   |
| Deployments  | list (w/ filters), get, create, update (flagged/tags/desc), delete                    |
| LogStreams    | create (SSE), addDevice, removeDevice, close                                           |

## API → UI Surface Map

Where each endpoint is consumed in the interface.

| Endpoint                                              | Method        | UI Surface                                              |
| ----------------------------------------------------- | ------------- | ------------------------------------------------------- |
| `/v5/auth`                                            | POST          | Login page — credentials step                           |
| `/v5/auth`                                            | POST + header | Login page — OTP step                                   |
| `/v5/auth/token`                                      | POST          | Transparent — token refresh on 401                      |
| `/v5/accounts/me`                                     | GET           | Navbar — username display                               |
| `/v5/products`                                        | GET           | Dashboard — project cards                               |
| `/v5/products`                                        | POST          | Dashboard — create project modal                        |
| `/v5/products/:id`                                    | GET           | Project detail page                                     |
| `/v5/products/:id`                                    | PATCH         | Project detail — inline rename / edit description       |
| `/v5/products/:id`                                    | DELETE        | Project detail — delete project action                  |
| `/v5/devicegroups`                                    | GET           | Dashboard (all groups, for device counts); Project detail |
| `/v5/devicegroups`                                    | POST          | Project detail — create group modal                     |
| `/v5/devicegroups/:id`                                | GET           | Group detail page                                       |
| `/v5/devicegroups/:id`                                | PATCH         | Group detail — rename, description, env_vars, load_code_after_blessing |
| `/v5/devicegroups/:id`                                | DELETE        | Group detail — delete group action                      |
| `/v5/devicegroups/:id/restart`                        | POST          | Group detail — restart all devices (hard)               |
| `/v5/devicegroups/:id/conditional_restart`            | POST          | Group detail — restart all devices (graceful)           |
| `/v5/devicegroups/:id/relationships/devices`          | POST          | Fleet page / group detail — assign devices to group     |
| `/v5/devicegroups/:id/relationships/devices`          | DELETE        | Fleet page / group detail — remove devices from group   |
| `/v5/devicegroups/:id/relationships/min_supported_deployment` | PUT  | Deployment history — set floor version                  |
| `/v5/devices`                                         | GET           | Fleet page — device table; Group detail — device list   |
| `/v5/devices/:id`                                     | GET           | Fleet page — device row detail                          |
| `/v5/devices/:id`                                     | PATCH         | Fleet page — inline device rename                       |
| `/v5/devices/:id`                                     | DELETE        | Fleet page — remove device from account                 |
| `/v5/devices/:id/restart`                             | POST          | Fleet page / group detail — restart device (hard)       |
| `/v5/devices/:id/conditional_restart`                 | POST          | Fleet page / group detail — restart device (graceful)   |
| `/v5/devices/:id/logs`                                | GET           | Fleet page — historical log drawer per device           |
| `/v5/deployments`                                     | GET           | Deployment history page; Dashboard (current deployment) |
| `/v5/deployments`                                     | POST          | Code editor — deploy button                             |
| `/v5/deployments/:id`                                 | GET           | Deployment history — deployment detail / diff           |
| `/v5/deployments/:id`                                 | PATCH         | Deployment history — pin/unpin, edit description/tags   |
| `/v5/deployments/:id`                                 | DELETE        | Deployment history — delete unpinned deployment         |
| `/v5/logstream`                                       | POST          | Logs page — open stream                                 |
| `/v5/logstream/:id`                                   | GET (SSE)     | Logs page — live log output                             |
| `/v5/logstream/:id/:deviceId`                         | PUT           | Logs page — add device chip to stream                   |
| `/v5/logstream/:id/:deviceId`                         | DELETE        | Logs page — remove device chip from stream              |

## Device Group Types

The API has 7 group types — not just dev/test/prod:

| Type                           | Zone color | Label shown in UI       |
| ------------------------------ | ---------- | ----------------------- |
| development_devicegroup        | Blue       | Development             |
| pre_production_devicegroup     | Amber      | Pre-production          |
| production_devicegroup         | Green      | Production              |
| pre_factoryfixture_devicegroup | Amber      | Factory prep            |
| factoryfixture_devicegroup     | Amber      | Factory                 |
| pre_dut_devicegroup            | Gray       | DUT staging             |
| dut_devicegroup                | Gray       | Device under test       |

## Theming

webTUI dark theme (`data-webtui-theme="dark"` on `<html>`).
Zone colors:
- Development  → `#4fc3f7` (blue)
- Test/Factory → `#ffb74d` (amber)
- Production   → `#81c784` (green)
- DUT          → `#9e9e9e` (gray)

---

# Scope of Work

## Priority 1 — Fix blank dashboard

Login works but the dashboard renders nothing. Debug response shape from `/products` and fix before anything else.

**Fixes previous pain point:** no real dashboard, "Products" means nothing.

The new dashboard is not a bare list. It answers: *what do I have and what needs attention?*
- Each project card shows: group count, total online devices, whether a group has no current deployment
- Groups with 0 devices or no deployment get a visual indicator
- Empty state has a clear call-to-action: "Create your first project"
- "Products" is relabelled "Projects" everywhere in the UI

## Priority 2 — Code editor + deploy

**Fixes previous pain point:** editor buried three levels deep, no path from main nav.

- Editor is reachable from the top nav and from any group card via a prominent "Edit code" button — not hidden in a submenu
- Route: `/products/:id/groups/:gid/editor`
- Split-pane: device code (left) | agent code (right)
- Squirrel syntax (CodeMirror or Monaco with JS highlighting as fallback)
- Toolbar: **Deploy** button (primary), description field, tags input — all labelled, none grayed out without explanation
- After deploy: banner shows truncated SHA (8 chars) + "View history" link
- "Deploy" replaces "Promote" — no jargon

**Key API details:**
- `device_code` and `agent_code` both required (can be empty string)
- Relationship body must include `devicegroup.type` alongside the id
- Response `sha` displayed as commit-style hash

## Priority 3 — Deployment history

**Fixes previous pain point:** dated draft selector dropdown, no version control vocabulary.

- Route: `/products/:id/groups/:gid/history` (not `/draft`)
- Reverse-chronological list; each row: 8-char SHA, timestamp, description, tags, flagged badge
- Current deployment highlighted with "current" badge — meaning is obvious
- Min supported deployment shown with a "floor" badge; click to change with confirmation dialog
- **Pin / Unpin** (replaces "flag/unflag" — plain English): pinned deployments cannot be deleted
- **Rollback** — one click re-deploys past code; creates a new deployment entry with a note referencing the original SHA
- **Delete** — only available on unpinned, non-current deployments; disabled state explains why

**Key API details:**
- Filter `filter[devicegroup.id]` to scope list to this group
- `flagged: true` blocks DELETE — PATCH `flagged: false` before deleting
- Tags regex: `/^[A-Za-z0-9_-*.]$/`, max 500 chars total

## Priority 4 — Fleet device table

**Fixes previous pain point:** overloaded Status/Manage columns, bare UUIDs, unclear page title.

- Route: `/devices` — titled "Devices", not "Account Development Devices"
- One column, one job:

| Column      | Content                                              |
| ----------- | ---------------------------------------------------- |
| Name        | Editable inline; falls back to truncated ID if unset |
| ID          | 8-char truncated, copyable, labelled "Device ID"     |
| Agent URL   | Explicit "Agent" label, copy button, external link   |
| Group       | Group name → links to group detail                   |
| Project     | Product name → links to project detail               |
| Status      | Online / Offline dot + text only                     |
| Actions     | Restart · Logs · Move · Delete (labelled buttons)    |

- Filters: project, group, group type, online/offline, unassigned
- **Move** dialog: pick project → pick group → confirm; uses `addDevices` / `removeDevices`
- **Restart**: hard restart or conditional restart — both labelled, difference explained in tooltip
- **Logs**: clicking Logs on a device opens the log stream panel with that device pre-added

## Priority 5 — Live log stream

**Fixes previous pain point:** no path to logs from main nav; had to navigate through Devices.

- Logs link in top nav — always one click away
- Route: `/logs` with a persistent slide-up panel option from device rows
- Up to 5 devices; each shown as a labelled chip (device name, not UUID)
- Per-device color coding on log lines
- Format toggle: structured (parsed JSON) vs raw text
- Search/filter bar across log content
- Auto-scroll with pause-on-hover
- One SSE stream per account — opening closes any existing stream

**Key API details:**
- `POST /logstream` → `data.id`
- `PUT /logstream/:id/:deviceId` to add (max 5; oldest dropped beyond limit)
- SSE events: `message`, `state_change`

## Priority 6 — env_vars editor

Group-level environment variables injected into Squirrel code at runtime.

- Section on the group detail page, collapsed by default
- Key/value table with inline add/edit/delete
- Save → `PATCH /devicegroups/:id` with updated `env_vars` object
- Inline notice: "Changes take effect after the next restart or deploy"

## Priority 7 — Factory pipeline view

Visual DAG for factoryfixture group relationships.

- Only shown on `factoryfixture` and `pre_factoryfixture` group detail pages
- Shows: this group → `production_target` → production group → `dut_target` → DUT group
- Read-only; each node links to that group's detail
- Useful for auditing that factory wiring is correct before a production run

---

# Milestones

- [x] Project scaffold (Vite + React 19 + TypeScript)
- [x] webTUI dark theme applied
- [x] Auth — login page, OTP step, token storage, refresh on 401
- [x] Vite proxy to bypass production API CORS
- [x] **Fix: blank dashboard after login**
- [x] Dashboard — project cards with device signal, create project modal (P1)
- [x] Project detail — group cards by zone type, create group modal, all 7 group types (P1)
- [x] Group detail — devices + current deployment + Edit code / History buttons (P1)
- [x] Code editor + deploy — CodeMirror 6 split pane, deploy toolbar, post-deploy SHA banner (P2)
- [x] Deployment history — pin/unpin, rollback, delete with confirmation, floor badge (P3)
- [x] Fleet device table — one column one job, inline rename, filter by project/status, restart, copy agent URL (P4)
- [x] Live log stream — SSE, per-device chips with restart + remove, filter, auto-scroll (P5)
- [x] env_vars editor — key/value table, inline add/edit/delete, save to group (P6)
- [ ] Factory pipeline view — DAG for factoryfixture group relationships (P7)

---

# UI Redesign Pass (v2) — Proposal

> Status: **proposal for human review** (2026-12-03). Nothing here is built yet.
> Scope chosen: redesign the 8 existing screens (P1–P6). P7 (factory pipeline) deferred.
> Direction chosen: give imp a deliberate visual identity **within** the webTUI + plain-CSS,
> dark-theme constraint — not a framework change.

v1 was an information-architecture spec, and it succeeded: the nav, the anti-jargon vocabulary,
the one-column-one-job tables are all right. What v1 never did was take a visual position, so the
built UI reads as webTUI defaults with real accessibility debt (full audit below). This pass fixes
that without touching the IA.

## The point of view

imp central operates **physical device fleets** — hardware in the field phoning home with
telemetry, receiving code deployments, streaming logs. The interface should read like an
**instrument panel for a fleet**, where state is legible at a glance and the editor and logs are
one reach away. That's the brief the aesthetic serves — not "generic dark admin dashboard."

One organizing idea drives every decision below:

**The interface has two voices — the machine's and the human's — and type, color, and layout
should make that split visible.** Machine-owned strings (device IDs, SHAs, MAC addresses, agent
URLs, log lines, Squirrel code) speak in **monospace**. Human-owned content (project names,
actions, prose, status) speaks in the **UI sans**. This isn't decoration: it tells you instantly
whether a string is something you typed or something a device reported. It's also why monospace —
flagged as a generic "small-label" tell in general — is a *deliberate, brief-grounded* choice here,
not a default.

## Design tokens (proposed)

All of these live in `src/index.css` as CSS variables; every screen pulls from them. This token
layer is the foundation — it must land before any screen work, because it's what lets us delete the
inline-style sprawl.

### Color — hierarchy by step, never by opacity

The current code conveys emphasis with `opacity: 0.3…0.8`. That's a generated-page tell *and* an
accessibility failure (dimmed grey fails WCAG contrast). Replace it with a real neutral ramp, a
reserved accent, and a semantic status set. (Exact hex to be contrast-validated at build; these are
the proposal.)

```
/* Neutrals — cool-cast dark, defined steps (not a tinted near-black) */
--bg-0:  #0c0f11   /* app background                      */
--bg-1:  #12171a   /* raised surface / cards              */
--bg-2:  #1a2125   /* inputs, hover                        */
--line:  #27323a   /* hairline borders                     */
--fg-2:  #7d8c94   /* secondary text  (>= 4.5:1 on bg-0)   */
--fg-1:  #aab7be   /* body text                            */
--fg-0:  #e8eef1   /* headings / high emphasis             */

/* Accent — the real brand cyan, RESERVED. Scarcity gives it meaning:
   primary actions, active nav, "live" indicators only. */
--accent:     #21abd4
--accent-dim: #16718c

/* Status — semantic liveness, DISTINCT from the zone taxonomy */
--ok:   #4ec9a5   /* online / success                       */
--warn: #e0a458   /* attention (e.g. group with no deploy)  */
--down: #5a6b73   /* offline (dim neutral — offline is not an error) */
--err:  #e06c5a   /* destructive / failure                  */
```

Two fixes this encodes:
- The brand color `#21abd4` is currently defined nowhere and used only on login; everywhere else
  the code borrows `--zone-dev` blue as a stand-in accent. This reclaims the brand as *the* accent.
- "Offline" today is rendered the same muted grey as "secondary text." Giving it a dedicated
  `--down` token separates *state* from *emphasis*.

**Zone palette — decided (keep the originals).** The existing zone hues stay as they are
(dev `#4fc3f7`, test/stage `#ffb74d`, prod `#81c784`, dut `#9e9e9e`). They carry forward from the
original imp UI and that continuity is worth keeping. The overlap between zone-prod green and status
`--ok` green is **intentional**: both read as "this is live and as it should be." Chips (zones) and
dots (status) keep them legible as distinct elements without forcing the colors apart.

### Type — two related dialects, one scale  *(decided: split human vs machine typefaces)*

- **Chrome / human — display sans:** `Space Grotesk`. Chosen deliberately (not Inter, the default).
  It descends from Space Mono, so the human face and the machine face share DNA — the "two voices
  of one system" idea, made literal.
- **Data / machine — monospace:** `IBM Plex Mono`. Engineered, legible at small sizes, pairs
  cleanly with Space Grotesk.
- Pairing **decided**: Space Grotesk + IBM Plex Mono.

One scale, six steps, replacing the ~11 ad-hoc rem values counted in the current code:

```
--t-xs:   0.75rem   /* 12px — mono meta, IDs            */
--t-sm:   0.8125rem /* 13px — secondary UI text         */
--t-base: 0.9375rem /* 15px — body / default            */
--t-md:   1.125rem  /* 18px — card titles, subheadings  */
--t-lg:   1.5rem    /* 24px — page titles               */
--t-xl:   2rem      /* 32px — dashboard signal numbers  */
```

### Space & structure

- Spacing scale `--sp-1…6`: `.25 / .5 / .75 / 1 / 1.5 / 2 rem`. Everything snaps to it.
- Keep **borders, not shadows** (webTUI idiom; also sidesteps the SaaS soft-grey-shadow tell). One
  `--line` hairline token, used consistently.
- **No ALL-CAPS tracked-out labels.** They're on every zone chip, table header, and section header
  today, and they're a top generated-page tell. Convey those with weight + `--fg-2` color + a
  hairline rule instead.

## Signature moment: the dashboard "fleet signal" strip

Spend the boldness here, keep everything else quiet. The dashboard today is a bare project grid.
Give it one instrument-panel moment at the top that answers "what needs attention?" across the whole
account — then the project cards below.

```
┌─ ◈ imp central ──────────── Projects  Devices  Logs ─────────── crubio  [ Log out ] ┐
│                                                                                     │
│   FLEET        ● 42 online        ○ 11 offline                                      │
│   ───────────────────────────────────────────────────────────────                  │
│   2 groups have no deployment  ›                                                     │
│                                                                                     │
│   Projects (4)                                                     [ + New project ] │
│   ┌────────────────┐  ┌────────────────┐  ┌────────────────┐                        │
│   │ Smart Thermostat│  │ Fleet Sensor   │  │ …              │                        │
│   │ 3 groups        │  │ 1 group        │  │                │                        │
│   │ ● 18   ○ 2      │  │ ● 24   ○ 9     │  │                │                        │
│   └────────────────┘  └────────────────┘  └────────────────┘                        │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

Deliberately a **text readout with status dots**, left-aligned — *not* gradient stat-cards with
drop shadows. That SaaS-card treatment is exactly the default this brief avoids. The attention line
("2 groups have no deployment") only appears when the count is > 0; silence means all-clear.

> Note: the API's `Device` exposes only `device_online` (boolean) — there is no liveness/heartbeat
> timestamp — so the strip shows **online / offline** only. An earlier draft showed a "stale" state;
> it's dropped because nothing in the data backs it.

## Kill-list — the generated-page tells currently in the code

1. **Opacity-as-hierarchy** (`0.3–0.8` everywhere) → real `--fg-*` / status color steps.
2. **ALL-CAPS tracked labels** → weight + color + rule.
3. **Middle-dot meta strings** (`8f3a… · 3 groups · 12 devices`) → discrete labelled fields.
4. **Glyph-only affordances** (`↗` agent link, `⎘` copy, `↺` restart) → keep an icon only *with* a
   word, or an accessible label. Matches the project rule "no icon-only buttons."
5. **Inline style objects** (~60% of styling, table headers re-declared per page) → tokens + shared
   primitives.

## Accessibility floor (fold into the same pass)

- **Contrast:** every text token hits ≥ 4.5:1 (≥ 3:1 for large). Validate at build.
- **Visible focus ring** on all interactive elements (only `.form-input:focus` exists today).
- **Modals:** focus trap, `Esc` to close, `role="dialog"` + `aria-modal`, labelled title. None exist
  now.
- **Nested interactive:** the dashboard product card is `role="button"` with clickable zone cards
  *inside* it — interactive-inside-interactive. Restructure: card is a plain link region, zone chips
  and actions are the real controls.
- **Reduced motion:** respect `prefers-reduced-motion`; keep the hover/transition set minimal anyway.
- **Live regions:** inline delete-confirm swaps and the log "Connected/Disconnected" state should be
  `aria-live` so they're announced.

## Per-screen notes

- **Login** — already the only screen using the brand color; make it the reference implementation of
  the new tokens. Lowercase field labels ("username", "password") become sentence-case.
- **Dashboard** — add the signal strip; rework the product card (fix nesting, drop the middle-dot
  string, show `● online / ○ offline` counts); real empty state already fine.
- **Project detail** — "· deployment active" becomes a status chip, not appended dim text; group
  cards otherwise keep their zone colors.
- **Group detail** — current-deployment banner becomes a proper labelled readout; env-vars section
  header loses the caps treatment; device table uses the shared Table primitive.
- **Editor** — toolbar is the one place a confident primary **Deploy** button should anchor; give it
  `--accent`. Error/last-deploy state moves to a stable inline region, not jittering toolbar text.
- **Deployment history** — `current` / `floor` / `pinned` badges move onto the status token set so
  their meaning is consistent with the rest of the app; keep the plain-English Pin/Rollback/Delete.
- **Fleet** — the densest table; biggest win from the shared Table primitive + real status column
  (`--ok`/`--down`) instead of the Material green dot.
- **Logs** — per-device chip colors should draw from a defined palette token set (they're hardcoded
  now); "Live Logs" title → "Logs" to match the nav label (vocabulary consistency).

## Suggested sequence (when approved)

1. **Token + type foundation** in `index.css` — everything depends on it.
2. **Shared primitives** — `Button`, `Table`, `Modal`, `Badge`, `StatusDot`, `PageHeader` — to
   delete the inline-style sprawl and make the rest of the work mechanical.
3. **Dashboard signal strip** — the one signature build.
4. **Screen-by-screen reskin** in the order above.
5. **A11y sweep** as the closing pass, with contrast + keyboard + screen-reader checks.

Each step is independently reviewable; the foundation + primitives (1–2) are the high-leverage core
and could ship before the rest is decided.

---

# References

- API library: https://github.com/electricimp/imp-central-api
- API spec: https://apidoc.electricimp.com/#tag/Auth
- Site config: https://api.electricimp.com/ui/config
- webTUI: https://webtui.ironclad.sh/
- Previous UI: https://impcentral.electricimp.com/
