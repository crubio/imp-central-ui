# Deploy code: stage + restart from the editor — design

Date: 2026-12-04
Status: approved (short design)

## Intent / why

The editor's **Deploy** button currently does a stage-only
`POST /deployments` (compiles code and sets it as the group's
`current_deployment`). Devices only pick up staged code on their next
natural reconnect — there's no way from the editor to push code to
running devices *now*. The old UI exposed three actions ("Build",
"Build & deploy", "Build & conditional restart"); we want that
capability back, but in plain deploy/restart vocabulary rather than the
API's "promote"/"build" holdover terms.

## Vocabulary (fixed)

Per the v1/v2 vocabulary decision ("Deploy" not "Promote"): the primary
verb is **Deploy**. The API's "promote"/"build" naming is never shown.

## Goals

Two **independent** toolbar controls, split along their real axes —
frequency and risk:

- **Deploy** (primary, frequent, low-risk) — stage code
  (`POST /deployments`). Devices pick it up on next reconnect. Gated on a
  dirty editor.
- **Restart** (secondary, infrequent, consequential) — a menu, always
  enabled, independent of whether code changed:
  1. **Graceful restart** — `server.onshutdown()` runs; only devices
     below `min_supported_deployment` hard-restart. Listed first (safe
     path). Executes immediately.
  2. **Restart all devices** — hard-reboot every device now. Requires an
     inline confirm (reboots live hardware).

"Deploy then restart" is two deliberate clicks — correct for an action
that reboots field hardware, and it keeps the two API operations
independent (no bundling, no skip-POST special case).

## Non-goals

- No new API wrappers — `deploymentsApi.create`,
  `deviceGroupsApi.restartDevices`, and
  `deviceGroupsApi.conditionalRestartDevices` all already exist.
- No tooltips in this phase (see Deferred).
- No change to min_supported_deployment management (that lives in
  history).

## API mapping (confirmed against apidoc.electricimp.com, impcentral.yaml)

Each control maps to exactly one call — no bundling:

| UI action | call |
|---|---|
| Deploy | `POST /deployments?nocode=true` (stage, becomes current) |
| Graceful restart | `POST /devicegroups/{id}/conditional_restart` |
| Restart all devices | `POST /devicegroups/{id}/restart` |

- `POST /deployments` requires `type`, `attributes` (device_code,
  agent_code, optional description/tags), `relationships.devicegroup` —
  already sent correctly.
- `nocode=true`: undocumented; only trims the echoed code from the 201
  body (bandwidth). Add it to the POST — harmless, matches old UI, and we
  reload code from the group's current_deployment GET anyway.
- Both restart endpoints return 204 and may need an explicit
  `Content-Length: 0` header depending on the proxy — verify at runtime;
  the existing wrappers POST with no body.

## Approaches considered (UX pass with frontend-design)

- **Split button** — primary "Deploy" + ▾ revealing "Deploy & restart"
  variants. Rejected: a split button implies the menu items are *forms
  of the primary action*, but restart-while-clean deploys nothing — the
  mismatch forces a "skip redundant POST when clean" special case and an
  odd disabled-primary/live-caret state.
- **Three inline buttons** — all visible, but flat hierarchy puts the
  hardware-rebooting action at the same visual weight as a safe deploy.
  Rejected (no clear hero; toolbar clutter).
- **Segmented restart "mode" + one Deploy** — a sticky mode is dangerous
  for a reboot action (set-and-forget → accidental mass reboot).
  Rejected.
- **Deploy + Restart menu (chosen).** Two independent controls split by
  frequency and risk; see Goals. Cleanest semantics, each control
  self-explanatory, no skip-POST special case.

## The how (decided)

- **Toolbar** (`src/pages/Editor.tsx`): two controls on the right, after
  the description input and status region:
  - **Deploy** — existing `Button variant="primary"`; `disabled` when
    not dirty or a request is in flight.
  - **Restart** — a `MenuButton` (new, generic): a quiet
    `variant="default"` trigger with a ▾ that opens a menu of actions,
    each with a short description line. Always enabled.
  - webTUI + plain CSS only; no external menu library.
- **Flow (independent calls):**
  - Deploy → `createDeployment.mutateAsync(...)`; status "Deployed <sha>".
  - Graceful restart → `conditionalRestart.mutateAsync()`; status
    "Graceful restart sent".
  - Restart all → inline confirm in the status region, then
    `restart.mutateAsync()`; status "Restarting all devices".
  - No chaining, no skip-POST logic — Restart never deploys.
- **Hooks:** add `useRestartDevices(groupId)` and
  `useConditionalRestartDevices(groupId)` in
  `src/hooks/useDeviceGroups.ts` wrapping the existing API wrappers
  (mutations; invalidate `['devices']` and `['devicegroups', groupId]`).
- **Post-action state:** keep the existing current_deployment reload
  chain (create invalidates the group → current_deployment GET refetches
  → panes + dirty baseline resync).

## Deploy gating (dirty state)

**Only Deploy is gated; Restart is fully independent.**

- Track a **dirty** flag = editor content differs from the loaded
  current-deployment code (exact string compare on both device and agent
  panes vs. the `current_deployment` GET result). Baseline is `''` for a
  never-deployed group.
- **Deploy** is **disabled when clean** — avoids duplicate deployments
  with identical code. Enables the moment either pane diverges.
- **Restart** (both items) is **always enabled** and acts on the group's
  current deployment regardless of editor state. No POST, ever.
- Feedback uses the **existing toolbar status region** (no toast system):
  success ("Deployed <sha>" / "Graceful restart sent" / "Restarting all
  devices"), the restart-all confirm, and failures. A zero-device group
  returns 204 on restart — treat as success.

## Deferred (later phase)

- **Tooltips.** This phase already puts a short description line under
  each Restart menu item (satisfying the "explain the risky actions"
  need inline). The deferred work is broader hover tooltips across other
  not-quite-obvious controls app-wide. Its own phase, not part of this
  work.

## Left to the builder

- `MenuButton` markup/interaction (click-outside to close, Escape,
  keyboard a11y) consistent with existing components.
- Restart-all inline-confirm presentation in the status region (mirror
  the existing Confirm/Cancel pattern in `DeploymentHistory`/`Fleet`).
- Exact success/error copy in the status region.
