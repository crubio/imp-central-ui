# IDE page — status & handoff

Last updated: 2026-12-04
Branch: `ui-redesign-v2` (ongoing; not merged to main)

A running status doc for the code-editor ("IDE") page. Read this first when
picking the work back up in a fresh context.

## Done & live-verified

All committed on `ui-redesign-v2`. Deploy flow confirmed end-to-end against
the live API (code loads, Check catches syntax errors, Deploy 201s, history
list populates).

| Feature | Spec | Key commits |
|---|---|---|
| Standalone editor entry (`/editor` picker + `/editor/:groupId` deep link) | `specs/2026-12-04-ide-standalone-entry-design.md` | folded into the `01b73c6` checkpoint |
| Load code from the group's current deployment (GET) | — | in checkpoint |
| Deploy + Restart toolbar (independent Deploy, Restart menu: graceful / restart-all w/ confirm) | `specs/2026-12-04-deploy-restart-toolbar-design.md` | `d8249ca`, `4cd3661`, `120a89d`, `239317e` |
| Syntax checking before deploy (Check button, deploy gating, inline CodeMirror markers) | `specs/2026-12-04-syntax-check-design.md` | `db448f5`, `8f01908`, `e82c0fa`, `7c4407e`, `c6aeb86`, `45c23b4` |
| Deploy POST shape + devicegroup subtype fix (+ zone-chip fix) | — | `440f3fd`, `3ce6330` |

## The 5 deployment API calls — all wired

`src/api/deployments.ts` + `src/hooks/useDeployments.ts`:
`list` (history, filter by devicegroup.id), `get` (load current deployment
code), `create` (deploy), `update` (pin/flag, description, tags), `delete`.
Restart via `deviceGroupsApi.restartDevices` / `conditionalRestartDevices`.

## Hard-won API facts (also in agent memory)

- **Deploy POST relationship is FLAT**: `relationships.devicegroup = { type: <subtype>, id }` — NO `data` envelope, and NO `product` relationship (both rejected with 400). The apidoc prose was wrong on both.
- **Devicegroup subtype** lives in the JSON:API top-level resource `type` (`development_devicegroup`, …), NOT `attributes.type` (which doesn't exist). Read `group.type`. `src/api/types.ts` `DeviceGroup.type` is typed `DeviceGroupType`.
- **`/utilities/syntax_check`** (undocumented): POST `{ data: { type: 'device_code'|'agent_code', attributes: { code } } }`, `Content-Type: application/vnd.api+json`. 204 = clean; 400 → `errors[0].meta[]` of `{ row, column, text, type: error|warning, file }`. One blob per call.
- `?nocode=true` on POST /deployments just trims the echoed code from the 201 body.
- Token in `.env.local` as `TOKEN=` expires ~1h; curl (not python) for live probes. Live POST /deployments is sandbox-blocked (it's a real write) — verify deploy via the running app, not curl.

## Open / deferred (non-blocking)

- Cosmetic Minors parked in review: a `resetStatus()` helper to dedup the Editor handler preludes; clean-path `setDiagnostics([])` symmetry between `handleDeploy` and `handleCheck`.
- **Tooltips phase** (deferred from the deploy-toolbar design): broader hover tooltips on not-quite-obvious controls app-wide. Restart menu items already carry inline descriptions.
- `deviceGroups.ts create` still sends `product: { data: {…} }` — an UNVERIFIED write path that may have the same envelope problem as the deployment POST. Test when next creating a group.
- No test framework in this project by design — verification is `npm run build` + `npm run lint` + a click-through in `npm run dev`.

## Next tasks

(To be filled in next session.)
