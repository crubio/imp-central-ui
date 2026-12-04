# Deploy + Restart Toolbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the editor two independent toolbar controls — a primary Deploy button (gated on a dirty editor) and a secondary Restart menu (always enabled; graceful + restart-all) — mapping each to a single impCentral call.

**Architecture:** The impCentral API layer already exists (`deploymentsApi.create`, `deviceGroupsApi.restartDevices`, `deviceGroupsApi.conditionalRestartDevices`). This work adds two restart hooks, a reusable `MenuButton` component (webTUI + plain CSS, no external menu lib), and rewires the editor toolbar into two independent controls: **Deploy** (primary, disabled unless the editor is dirty — editor text vs. loaded current-deployment code) and **Restart** (secondary menu, always enabled, acts on the current deployment and never POSTs). Restart-all is inline-confirmed. Feedback reuses the existing toolbar status region.

**Tech Stack:** React 19, TypeScript 7, React Router v8, TanStack Query v5, webTUI CSS. No test runner.

**Spec:** `docs/superpowers/specs/2026-12-04-deploy-restart-toolbar-design.md`

## Global Constraints

- **No test framework.** Verification for every task is: `npm run build` (runs `tsc -b && vite build`) exits 0, `npm run lint` (oxlint) exits 0, and the stated visual check in `npm run dev`. Do NOT introduce a test runner.
- **webTUI + plain CSS only.** Never add an external UI component library. Custom classes live in `src/index.css`; webTUI custom attributes (`size-=""`, `box-=""`) typecheck directly — do NOT add `// @ts-expect-error webTUI` (it is itself a build error, `TS2578`).
- **Vocabulary is fixed:** "Deploy" not "Promote"/"Build". The graceful action is labeled **"graceful restart"**. Never surface API "promote"/"build" terms.
- **Relationship reads are flat:** `group.relationships.current_deployment.id` (no `.data`). Writes use the `data` envelope (unchanged, already correct).

## Review Focus

- **Deploy while clean** → Deploy is disabled; it must never POST a no-change deployment. (Task 3 verify.)
- **Restart, any editor state** → always enabled; restarts the current deployment and must NEVER POST a deployment, dirty or clean. (Task 3 verify.)
- **Restart all** → must require an inline confirm before rebooting (guards against accidental mass reboot of live hardware). (Task 3 verify.)
- **Group with zero devices** → both restart endpoints return 204 and must be treated as success, not an error. (Task 3 verify.)
- **Never-deployed group (no current_deployment)** → editor is dirty as soon as any code is typed so Deploy enables; Restart items still render and fire without crashing. (Task 3 verify.)

---

### Task 1: Restart hooks + nocode on create

**Files:**
- Modify: `src/api/deployments.ts` (add `nocode` to `create`)
- Modify: `src/hooks/useDeviceGroups.ts` (add two restart hooks)

**Interfaces:**
- Consumes: existing `deviceGroupsApi.restartDevices(id)`, `deviceGroupsApi.conditionalRestartDevices(id)`, `deploymentsApi.create(attrs, devicegroupId)`.
- Produces:
  - `deploymentsApi.create(attrs, devicegroupId)` now POSTs to `/deployments?nocode=true`.
  - `useRestartDevices(groupId: string)` → mutation, `mutateAsync()` → `Promise<null>`.
  - `useConditionalRestartDevices(groupId: string)` → mutation, `mutateAsync()` → `Promise<null>`.

- [ ] **Step 1: Add `?nocode=true` to the create POST** in `src/api/deployments.ts` — change the `create` method's path from `'/deployments'` to `'/deployments?nocode=true'`. Body unchanged.

- [ ] **Step 2: Add the two restart hooks** in `src/hooks/useDeviceGroups.ts`, matching the existing `useMutation` style in that file. Each takes `groupId: string`, calls the matching `deviceGroupsApi` method, and `onSuccess` invalidates `['devices']` and `['devicegroups', groupId]`.

```ts
export function useRestartDevices(groupId: string) // calls deviceGroupsApi.restartDevices(groupId)
export function useConditionalRestartDevices(groupId: string) // calls deviceGroupsApi.conditionalRestartDevices(groupId)
```

- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0.

- [ ] **Step 4: Commit**

```bash
git add src/api/deployments.ts src/hooks/useDeviceGroups.ts
git commit -m "feat(deploy): add restart hooks and nocode on deployment create"
```

---

### Task 2: MenuButton component

**Files:**
- Create: `src/components/MenuButton.tsx`
- Modify: `src/index.css` (menu-button + menu classes)

**Interfaces:**
- Consumes: existing `.btn`/`.btn--primary` styling and the `Button` conventions in `src/components/Button.tsx`.
- Produces:

```ts
export interface MenuAction {
  label: string           // item title, e.g. "Graceful restart"
  description?: string     // short line under the title
  onSelect: () => void
  disabled?: boolean
}
export interface MenuButtonProps {
  label: string           // trigger text, e.g. "Restart" (a ▾ is appended)
  actions: MenuAction[]
  disabled?: boolean       // disables the whole control (e.g. in-flight)
  variant?: 'default' | 'primary'
}
export function MenuButton(props: MenuButtonProps): React.JSX.Element
```

- [ ] **Step 1: Implement `MenuButton`** in `src/components/MenuButton.tsx` — a single trigger `<button>` (label + `▾`) that toggles an absolutely-positioned menu (`<ul>`) of `actions`. Each item is a real `<button>` showing `label` and, when present, a smaller `description` line below it; selecting a (non-disabled) item closes the menu and calls `onSelect`. Close the menu on outside click (`useEffect` + `document` mousedown listener) and on `Escape`. Use `.btn` plus the new classes from Step 2. Menu items are real buttons so they are tab/Enter reachable.

- [ ] **Step 2: Add styles** in `src/index.css` — a `.menu-btn` wrapper (inline-flex, position relative), a `.menu-btn__menu` (absolute, right-aligned under the trigger, using existing `--bg`/`--line`/`--fg` tokens), `.menu-btn__item` with a title + `.menu-btn__item-desc` (smaller, `--fg-2`) and hover/disabled states. Reuse existing token variables; no new colors.

- [ ] **Step 3: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0.

- [ ] **Step 4: Commit**

```bash
git add src/components/MenuButton.tsx src/index.css
git commit -m "feat(ui): add MenuButton component"
```

---

### Task 3: Wire the editor toolbar

**Files:**
- Modify: `src/pages/Editor.tsx`

**Interfaces:**
- Consumes: `MenuButton` (Task 2); `useRestartDevices`, `useConditionalRestartDevices` (Task 1); existing `Button`, `useCreateDeployment`, `useDeployment`, current-deployment load effect.

- [ ] **Step 1: Add a dirty flag.** Capture the loaded current-deployment code into state when the `currentDeployment` GET resolves (reuse the existing load effect — set both the editor panes and a `loadedDeviceCode`/`loadedAgentCode` baseline), and compute `dirty = deviceCode !== loadedDeviceCode || agentCode !== loadedAgentCode`. For a never-deployed group the baseline is `''`, so any typed code is dirty.

- [ ] **Step 2: Two independent controls** in the toolbar (keep the description input + fixed-width status region):
  - **Deploy** — existing `Button variant="primary"`, `onClick={handleDeploy}`, `disabled={!dirty || busy}` (`busy` = any of the three mutations pending).
  - **Restart** — `MenuButton label="Restart" variant="default" disabled={busy}` with actions (order matters — graceful first):
    - `{ label: 'Graceful restart', description: 'Lets devices finish, then reload', onSelect: handleGraceful }`
    - `{ label: 'Restart all devices', description: 'Reboots every device now', onSelect: () => setConfirmRestartAll(true) }`

- [ ] **Step 3: Handlers (each one call, no chaining).**
  - `handleDeploy()`: `await createDeployment.mutateAsync({ device_code, agent_code, description })`; status "Deployed <sha>". (Reload chain resyncs panes + baseline → Deploy re-disables.)
  - `handleGraceful()`: `await conditionalRestart.mutateAsync()`; status "Graceful restart sent".
  - `handleRestartAll()`: fired only from the confirm; `await restart.mutateAsync()`; status "Restarting all devices". Restart handlers never POST a deployment.
  - Wrap each in try/catch → failures to the status region (`--err`).

- [ ] **Step 4: Restart-all inline confirm.** Add `confirmRestartAll` state; when true, render a Confirm/Cancel pair in the status region (mirror the Confirm/Cancel pattern in `src/pages/DeploymentHistory.tsx`). Confirm → `handleRestartAll()` then clear; Cancel → clear. Graceful restart needs no confirm.

- [ ] **Step 5: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0.

- [ ] **Step 6: Visual verification** — Run `npm run dev`, open a deployed group's editor:
  - On load (clean): **Deploy** disabled; **Restart** enabled.
  - Edit a pane → Deploy enables. Click Deploy → status "Deployed <sha>"; after refetch, panes/baseline resync and Deploy disables again. Confirm exactly one new row on the history page.
  - **Restart ▸ Graceful restart** (clean) → status "Graceful restart sent"; history page shows **no** new deployment row.
  - **Restart ▸ Restart all devices** → inline Confirm/Cancel appears; Cancel aborts; Confirm → status "Restarting all devices", still no new deployment row.
  - Open a never-deployed group → panes blank, typing enables Deploy; opening the Restart menu and firing graceful does not crash.
  - Menu closes on outside click and Escape.

- [ ] **Step 7: Commit**

```bash
git add src/pages/Editor.tsx
git commit -m "feat(deploy): wire independent deploy + restart controls with dirty gating"
```
