# imp-central-ui developer skill

React 19 + Vite + TypeScript SPA. Talks to `https://api.electricimp.com/v5` via a Vite dev proxy at `/api/v5`. Uses webTUI dark theme for all chrome. Never use an external UI component library — stay on webTUI + plain CSS.

---

## Stack

| Layer | Library |
|---|---|
| Framework | React 19 + Vite 8 + TypeScript 7 |
| Routing | React Router v8 |
| Data fetching | TanStack Query v5 |
| Editor | CodeMirror 6 (`codemirror` meta-package + `@codemirror/lang-javascript` + `@codemirror/theme-one-dark`) |
| CSS | webTUI (`@webtui/css`) + `src/index.css` custom classes |

---

## Project layout

```
src/
  api/           # fetch wrappers — one file per resource
  hooks/         # TanStack Query hooks — one file per resource
  components/    # Shared UI (Navbar, CodeEditor)
  pages/         # Route-level views
  utils/zones.ts # Zone type → CSS class / label mapping
  context/AuthContext.tsx
  App.tsx        # Routes
  index.css      # All custom CSS
```

---

## API client

**File:** `src/api/client.ts`

All authenticated API calls go through `api.{get,post,patch,put,delete}`. The client:
- Always sends `Content-Type: application/vnd.api+json` (required by the API even on bodyless POSTs)
- Attaches `Authorization: Bearer <token>` from localStorage
- On 401: refreshes via `POST /auth/token` then retries once
- On persistent 401: clears tokens and redirects to `/login`
- Returns `null` on 204 responses

```ts
// All responses are JSON:API shaped — always unwrap .data
const res = await api.get<JsonApiListResponse<Product>>('/products')
const products = res.data   // Product[]

// DELETE can take a body (relationship endpoints need it)
api.delete('/devicegroups/:id/relationships/devices', { data: [...] })
```

**Auth requests** (login, token refresh) use a separate `authRequest()` helper with `Content-Type: application/json` — do not use `api.*` for auth.

---

## Adding a new API resource

1. Create `src/api/myResource.ts` — export a `myResourceApi` object with methods that call `api.*`
2. Create `src/hooks/useMyResource.ts` — wrap each call in `useQuery` / `useMutation`
3. Add types to `src/api/types.ts`

Pattern for list + get + mutations:

```ts
// src/api/myResource.ts
import { api } from './client.ts'
import type { JsonApiResponse, JsonApiListResponse, MyResource } from './types.ts'

export const myResourceApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString()
    return api.get<JsonApiListResponse<MyResource>>(`/myresource${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => api.get<JsonApiResponse<MyResource>>(`/myresource/${id}`),
  create: (attrs: { name: string }, parentId: string) =>
    api.post<JsonApiResponse<MyResource>>('/myresource', {
      data: {
        type: 'myresource',
        attributes: attrs,
        relationships: { parent: { data: { type: 'parent', id: parentId } } },
      },
    }),
  update: (id: string, attrs: Partial<{ name: string }>) =>
    api.patch<JsonApiResponse<MyResource>>(`/myresource/${id}`, {
      data: { type: 'myresource', id, attributes: attrs },
    }),
  delete: (id: string) => api.delete<null>(`/myresource/${id}`),
}
```

```ts
// src/hooks/useMyResource.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { myResourceApi } from '../api/myResource.ts'

export function useMyResources(parentId?: string) {
  return useQuery({
    queryKey: ['myresource', { parentId }],
    queryFn: () => myResourceApi.list(parentId ? { 'filter[parent.id]': parentId } : {}),
    enabled: parentId !== undefined ? !!parentId : true,
  })
}

export function useCreateMyResource(parentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (attrs: { name: string }) => myResourceApi.create(attrs, parentId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['myresource', { parentId }] }),
  })
}
```

---

## Adding a new page

1. Create `src/pages/MyPage.tsx`
2. Add a `<Route>` in `src/App.tsx` inside `<RequireAuth>`
3. Add a `<NavLink>` in `src/components/Navbar.tsx` if it's a top-level destination

Route shape follows the resource hierarchy:
```
/products/:productId/groups/:groupId/editor
/products/:productId/groups/:groupId/history
/devices
/logs
```

No `/ide/` prefix. No `/draft` suffix. Human-readable paths only.

---

## Device group types

All 7 types are defined in `src/api/types.ts` as `DeviceGroupType`. Always use the shared helpers from `src/utils/zones.ts` — never inline zone mapping:

```ts
import { zoneClass, zoneLabel } from '../utils/zones.ts'

// zoneClass(type) → 'dev' | 'test' | 'prod' | 'dut'
// zoneLabel(type) → human string e.g. 'Pre-production'

<div className={`zone-card zone-card--${zoneClass(group.attributes.type)}`}>
  <div className="zone-card__label">{zoneLabel(group.attributes.type)}</div>
```

Zone CSS classes and their colors:
- `--dev` → blue `#4fc3f7`
- `--test` → amber `#ffb74d` (pre_production, pre_factoryfixture, factoryfixture)
- `--prod` → green `#81c784`
- `--dut` → gray `#9e9e9e` (pre_dut, dut)

---

## CSS conventions

All custom classes live in `src/index.css`. Do not add `<style>` blocks or CSS modules.

Key classes:
- `.page` — page wrapper with max-width + padding
- `.page-header` — flex row, space-between, used at top of every page
- `.grid-cards` — responsive card grid
- `.zone-card`, `.zone-card--{dev|test|prod|dut}` — colored group cards
- `.zone-badge--{dev|test|prod|dut}` — inline zone label pill
- `.badge`, `.badge--{dev|test|prod}` — small status pills (current, pinned, floor)
- `.tag` — monospace tag chip
- `.th`, `.td` — table header/cell with consistent padding + border
- `.modal-overlay`, `.modal`, `.modal__header`, `.modal__body` — modal pattern
- `.form-label`, `.form-input` — vertically stacked label + input
- `.editor-toolbar` — fixed-height toolbar for the code editor
- `.back-link` — small dimmed back nav link
- `.status-dot--{online|offline}` — colored dot for device status
- `.state-{loading|empty|error}` — centered placeholder states

For inline styles, use CSS variables: `var(--zone-dev)`, `var(--zone-prod)`, `var(--foreground2, #444)`, `var(--background1, #1a1a1a)`.

---

## webTUI components

webTUI uses custom HTML attributes. TypeScript will complain — suppress with `// @ts-expect-error webTUI`:

```tsx
<button
  // @ts-expect-error webTUI
  box-=""
  size-="small"
  onClick={handler}
>
  Label
</button>
```

Always include a text label on buttons. Never use icon-only buttons.

---

## Modals

Use the `.modal-overlay` + `.modal` pattern from `src/index.css`. Click on overlay closes it. Example:

```tsx
function MyModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          Title
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.5 }}>×</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <label className="form-label">
            Field name
            <input className="form-input" ... />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
            <button box-="" size-="small" type="button" onClick={onClose}>Cancel</button>
            <button box-="" size-="small" type="submit">Confirm</button>
          </div>
        </form>
      </div>
    </div>
  )
}
```

---

## IDs and UUIDs

Never show a bare UUID as a primary identifier. Always truncate to 8 chars and label it:

```tsx
<span style={{ fontFamily: 'monospace', fontSize: '0.72rem', opacity: 0.4 }}>
  {someId.slice(0, 8)}
</span>
```

For deployments, prefer `attributes.sha` over `id` as the display hash. Fall back to `id.slice(0, 8)` if `sha` is absent.

---

## Key API gotchas

- `flagged` (not `flagged_for_delete`) is the attribute name on Deployment. `flagged: true` blocks DELETE.
- Creating a deployment requires `device_code` and `agent_code` — both must be present (empty string is valid).
- Relationship bodies must include `type` alongside `id`: `{ data: { type: 'devicegroup', id: '...' } }`.
- `POST /logstream` with no body still needs `Content-Type: application/vnd.api+json` — the client sends it always.
- SSE (`GET /logstream/:id`) does not support custom headers. Auth is handled via query param.
- `DELETE /devicegroups/:id/relationships/devices` needs a body with the device IDs to remove — use `api.delete(path, body)`.

---

## Design rules (non-negotiable)

1. Editor and logs reachable in one click from anywhere — always visible in the top nav.
2. No jargon: "Projects" not "Products", "Deploy" not "Promote", "Rollback" not "revert to draft".
3. Nav chrome never changes shape between pages.
4. Every UUID shown to the user is truncated to 8 chars, labelled, and copyable.
5. No icon-only buttons. Disabled states must explain why.
6. One column, one job in tables — no overloaded cells.
