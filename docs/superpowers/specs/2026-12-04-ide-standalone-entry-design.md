# IDE page: reachable from everywhere — design

Date: 2026-12-04
Status: approved (short design)

## Intent / why

The code editor (IDE) is only reachable today via a fully-hydrated,
nested URL (`/products/:productId/groups/:groupId/editor`). It can only be
opened from a specific group's context, and the URL is ugly. We want the
editor reachable from anywhere: as a blank page you open and then pick a
group for, and as a deep link from another page (e.g. Fleet) that arrives
already pointed at a group's code.

## Goals

- A **blank** entry (`/editor`) with no context: shows a product → group
  picker; selecting a group loads that group's deployment (code) list.
- A **hydrated** entry (`/editor/:groupId`) that any page can link to with
  just a group id, landing straight in that group's code.
- A clean URL: one param (`groupId`), no product in the path.
- A Navbar entry so the editor is reachable from the top level.

## Non-goals

- No change to the five `/v5/deployments` API calls — they are already
  wired (`list`/`get`/`create`/`update`/`delete` in `src/api/deployments.ts`
  via `useDeployments` et al.). This work is navigation/entry only.
- No change to deploy, rollback, pin, delete, or history behavior.
- No multi-group / tabbed editing. One group at a time.

## Anti-goals

- Don't leave two competing route schemes for the editor.
- Don't require `productId` anywhere the group already implies it.

## Constraints

- The editor's data all keys off `groupId` (`filter[devicegroup.id]`).
- The product id is **derived** from the group's
  `relationships.product.id` (flat shape — see
  [[impcentral-api-quirks]]), used only for back-links. No separate
  product fetch needed for hydration.

## Approaches considered

- **A — one route family, picker as the editor's empty state (chosen).**
  `/editor` and `/editor/:groupId`; the Editor component renders the
  picker when there's no `groupId` and the panes once there is. Least
  code, kills the nested URL, makes linking a one-liner.
- **B — separate picker landing page + editor page.** Cleaner separation
  but an extra file, an extra click, and two components that both know
  about groups. Rejected as overkill for an empty state.
- **C — keep the nested URL, bolt a blank entry that redirects into it.**
  Preserves existing links but keeps the ugly URL and leaves two route
  schemes. Rejected — fights the clean-URL goal.

## The how (decided)

- **Routes:** replace `/products/:productId/groups/:groupId/editor` with
  `/editor` and `/editor/:groupId`.
- **Editor component (`src/pages/Editor.tsx`):**
  - Read `groupId` from params (now optional).
  - **No `groupId`:** render the product → group picker in place of the
    panes/toolbar actions. Two dropdowns: product (from `useProducts`),
    then group (from `useDeviceGroups(productId)`, enabled once a product
    is chosen). Selecting a group `navigate(\`/editor/${groupId}\`)`.
  - **Has `groupId`:** current behavior — `useDeviceGroup`,
    `useDeployments`, load latest code, deploy. Derive `productId` from
    `group.relationships.product.id` for the "← group" / history links
    instead of from the URL.
- **Navbar:** add an "Editor" (or "Code") `NavLink` to `/editor`.
- **Update existing links** to the new `/editor/:groupId` shape:
  - `src/pages/DeploymentHistory.tsx` — "Edit code" link + rollback's
    post-deploy `navigate`.
  - `src/pages/DeviceGroupDetail.tsx` — any editor link.
  - `src/pages/Editor.tsx` — its own history button / back-link targets.

## Left to the builder

- Exact Navbar label ("Editor" vs "Code") and placement among existing
  links.
- Picker styling / empty-state copy, reusing existing `form-input` select
  styling (as Fleet does).
- Whether the hydrated back-link points to the group detail page (keep
  current target, now with derived product id).
