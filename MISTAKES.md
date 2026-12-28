# impCentral API — Mistakes & Gotchas

A living record of where the impCentral v5 API (`https://api.electricimp.com/v5`,
proxied in dev as `/api/v5`) is **wrong, undocumented, or out of date** relative
to its own OpenAPI spec (`https://apidoc.electricimp.com`) and the obvious
JSON:API conventions.

We don't control the API and it changes rarely, so treat this file as the
source of truth over the apidoc and over our TypeScript types. **When a value
renders as 0 / empty / "undefined" or a write 400s, dump the real response
before "fixing" the code** — the payload usually disagrees with the docs.

How to probe (read-only is safe; writes are not):
```bash
TOKEN=$(grep '^TOKEN=' .env.local | cut -d= -f2-)   # ~1h expiry; grab fresh from browser localStorage (imp_access_token)
curl -s -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.api+json" \
  https://api.electricimp.com/v5/devicegroups
# Use curl, NOT python urllib (SSL cert verify fails on this Mac).
# Do NOT curl-probe POST /deployments — it creates a real deployment and
# overwrites the group's running code. Verify deploy via the running app.
```

Legend: **DOC-WRONG** = apidoc states something false · **UNDOC** = real behavior
not in the apidoc · **TYPE-WRONG** = our old TS types were wrong (now fixed).

---

## Reads

### 1. Relationships are flattened on reads (DOC-WRONG / JSON:API violation)
Read responses return `relationships.X` as `{ type, id }` **directly**, not the
JSON:API `{ data: { type, id } }`. Reading `?.data?.id` silently yields
`undefined`. Codebase read paths use `relationships.X.id`.

### 2. Devicegroup subtype lives in the top-level `type`, not attributes (TYPE-WRONG)
A devicegroup's subtype (`development_devicegroup`, `production_devicegroup`,
`dut_devicegroup`, `factoryfixture_devicegroup`, `pre_*`) is the JSON:API
**top-level resource `type`**. There is **no `attributes.type`** at all
(`attributes` = name/description/region/target_os/created_at/updated_at/env_vars).
- Bit us twice: the deploy guard threw "Device group not loaded" (read
  `attributes.type` → undefined), and `zoneClass`/`zoneLabel` silently
  defaulted every group to "DUT"/blank.
- Fix: read `group.type`. `src/api/types.ts` now types `DeviceGroup.type` as
  `DeviceGroupType`.

### 3. Devicegroups carry no device count (UNDOC gap)
No `attributes.devices`, no `devices` relationship. Count devices client-side by
filtering the devices list on `relationships.devicegroup.id`.

### 4. Devices carry direct product AND devicegroup relationships
A device has both `relationships.product` and `relationships.devicegroup`
(`{ type, id }`); the devicegroup rel `type` is the **subtype**
(e.g. `development_devicegroup`), not generic `devicegroup`.

---

## Writes

### 5. POST /deployments — relationship is FLAT, needs the subtype, rejects product (DOC-WRONG ×2)
Correct, working `relationships` block (derived from the live 400 errors):
```json
"relationships": { "devicegroup": { "type": "development_devicegroup", "id": "<uuid>" } }
```
Three independent 400 causes:
- **No `data` envelope.** `devicegroup: { data: { type, id } }` →
  "unexpected property 'data'" + "missing 'id'" + "missing 'type'". The
  identifier must be flat. (This was the original cryptic "missing 'id'".)
- **`type` must be the specific subtype**, not `'devicegroup'`.
- **No `product` relationship.** The apidoc PROSE says "pass product and
  devicegroup"; the server returns "unexpected property 'product'". Prose is
  wrong — send devicegroup only.

NOTE: this FLAT-on-write shape contradicts the earlier assumption that "all
writes use the `data` envelope." Verify envelope expectations **per endpoint**.

### 6. deviceGroups.ts `create` sends `product: { data: {...} }` — UNVERIFIED
Given #5, this write path may have the same envelope problem. Untested against
the live API. Test when next creating a group; fix if it 400s.

---

## Undocumented endpoints / params

### 7. POST /utilities/syntax_check (UNDOC) — compile without deploying
Not in the apidoc at all. One code blob per request (call twice for both panes).
```
POST /v5/utilities/syntax_check
Content-Type: application/vnd.api+json        (required; plain JSON → 415)
{ "data": { "type": "device_code" | "agent_code", "attributes": { "code": "<src>" } } }
```
- Valid → **204** empty.
- Invalid → **400** with `errors[0].meta[]`: `{ row, column, text, type:
  "error"|"warning", file }`, `errors[0].code = "CX005"`. `row`/`column` are
  1-based — enough for inline CodeMirror markers.

### 8. `?nocode=true` on POST /deployments (UNDOC)
Only trims the echoed `device_code`/`agent_code` from the 201 response body
(bandwidth). No behavioral effect.

---

## General

- The apidoc is a JS-rendered Redoc page; WebFetch sees only the shell. The
  actual OpenAPI spec is `https://apidoc.electricimp.com/impcentral.yaml`
  (fetch with a browser UA to dodge the 403).
- Strict `Content-Type: application/vnd.api+json` on API calls (auth endpoints
  use `application/json`). Wrong content type → 415.
- There is no test framework in this repo by design. Verify API-shape fixes by
  dumping the live response and by a click-through in `npm run dev`.
