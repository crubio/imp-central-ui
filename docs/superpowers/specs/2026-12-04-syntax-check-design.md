# Syntax checking before deploy — design

Date: 2026-12-04
Status: approved

## Intent / why

Today Deploy POSTs whatever is in the editor straight to a deployment.
Squirrel that doesn't compile can be pushed, breaking devices. impCentral
exposes `/v5/utilities/syntax_check`, which compiles code without
deploying and returns line-level diagnostics. We want Deploy to run that
check first and refuse to ship code with compilation errors, showing the
errors where they happen so the user can fix them.

## Goals

- **Deploy is gated on a clean compile.** Clicking Deploy first syntax-
  checks both panes; if either has an **error**, the deploy is blocked and
  the diagnostics are shown. No new deployment is POSTed.
- **Errors render inline** in CodeMirror — gutter marker, underline at the
  exact row/column, hover text — via `@codemirror/lint`.
- **A manual "Check" action** lets the user validate without deploying.
- **Warnings don't block.** Diagnostics marked `warning` are shown inline
  but still allow the deploy; only `error` severity blocks.

## Non-goals

- No live/as-you-type checking (debounced continuous validation). This
  design is deploy-triggered + manual only; live can layer on later.
- No auto-fix, formatting, or linting beyond what the compiler returns.
- No change to the Restart actions — they don't deploy code, so they are
  not gated on a syntax check.
- No blocking of the restart/graceful paths.

## Anti-goals

- Don't swallow the compiler's row/column/text into a generic "bad code"
  message — the whole point is precise, located errors.
- Don't treat a 400 compilation result as a thrown network error.

## Constraints / API contract (confirmed live; see memory
`deployment-post-and-syntax-check`)

```
POST /v5/utilities/syntax_check
Content-Type: application/vnd.api+json        (required)
{ "data": { "type": "device_code" | "agent_code",
            "attributes": { "code": "<source>" } } }
```
- Valid code → **204** empty body.
- Invalid → **400** with `errors[0].meta[]`, each:
  `{ row (1-based), column (1-based), text, type: "error"|"warning",
     file: "device_code"|"agent_code" }`, `errors[0].code = "CX005"`.
- **One blob per request** — device and agent are two separate calls.
- The shared `api.post` THROWS on non-2xx, which would turn a 400
  compilation result into an exception and lose `meta[]`. The syntax-check
  call must therefore NOT go through `api.post`; it needs a dedicated
  fetch that treats 204 as "clean" and 400+CX005 as "diagnostics", and
  only throws on real transport/auth failures (401/5xx).
- Project rules: webTUI + plain CSS for chrome; `@codemirror/lint` is an
  official `@codemirror/*` editor package (same family as the existing
  `@codemirror/lang-javascript` / theme deps), not a UI-component library,
  so it's permitted. No test framework — verify via build + lint + dev.

## Approaches considered

- **A — check on deploy, block, errors in a toolbar panel (no inline).**
  Cheapest (no `CodeEditor` change, no dep) but throws away the row/column
  the API gives us. Rejected: worse UX than the data supports.
- **B — check on deploy, block, errors INLINE + manual Check (chosen).**
  Uses `@codemirror/lint` for gutter/underline/hover at the exact spot,
  plus a Check action. Best fit for the located diagnostics.
- **C — live as-you-type + inline.** Best feel but two API calls per edit
  burst and the most plumbing (debounce, in-flight cancel). Over-scoped;
  layers cleanly on top of B later.

## The how (decided)

### Data flow
1. `src/api/client.ts`: add an exported
   `authedFetch(path: string, init?: RequestInit): Promise<Response>` that
   attaches the bearer token and performs the SAME 401 → refresh → retry
   as `request()`, but returns the raw `Response` WITHOUT throwing on
   non-2xx. (`request()` may optionally be refactored onto it — builder's
   call — but that is not required.) `BASE` stays as-is (`'/api/v5'`
   default); syntax-check calls `${BASE}/utilities/syntax_check`,
   consistent with every other path.
2. New `src/api/utilities.ts`:
   `syntaxCheck(target: 'device_code' | 'agent_code', code: string):
   Promise<SyntaxDiagnostic[]>` — built on `authedFetch`. Returns `[]` on
   204; on 400 parses `errors[0].meta` into `SyntaxDiagnostic[]`; throws on
   other non-2xx (e.g. 5xx) and transport failures. Content-Type
   `application/vnd.api+json`.
   `interface SyntaxDiagnostic { line: number; column: number; message:
   string; severity: 'error' | 'warning'; target: 'device_code' |
   'agent_code' }` (`line`/`column` carried through from row/column).
3. A thin orchestration helper (in a hook `src/hooks/useSyntaxCheck.ts` or
   inline in Editor — builder's call): given the two code strings, call
   `syntaxCheck` for each **non-empty** pane (skip empty — nothing to
   compile), concatenate the diagnostics. Returns `{ diagnostics,
   hasError }` where `hasError = any severity === 'error'`.

### CodeEditor (inline rendering)
- Add `@codemirror/lint` to the editor extensions (`lint` gutter + the
  diagnostics field).
- Extend `CodeEditor` props with `diagnostics?: EditorDiagnostic[]`
  (`{ line; column; message; severity }`). A `useEffect` on `diagnostics`
  converts each to a CodeMirror `Diagnostic` — `from =
  view.state.doc.line(line).from + (column - 1)`, `to = from + 1` (clamp to
  line end) — and dispatches `setDiagnostics(view.state, diags)`.
- Clear a pane's markers when its content changes (stale after an edit):
  dispatch empty diagnostics on `docChanged`, or have the parent drop that
  pane's diagnostics on change. Builder's call; the markers must not
  linger on code the user has since edited.

### Editor wiring
- `handleDeploy()` becomes: set `checking`; run the orchestration over the
  current `deviceCode`/`agentCode`; route diagnostics to the two panes
  (filter by `target`); if `hasError`, set status "Can't deploy — N
  error(s)" and STOP (no POST); else clear diagnostics and proceed with
  the existing `createDeployment.mutateAsync(...)` flow.
- New **Check** control in the toolbar (a `Button`, `variant="default"`):
  runs the same orchestration, shows the diagnostics inline, and reports
  "No errors" / "N error(s), M warning(s)" in the status region. Never
  POSTs.
- `busy` now includes `checking`; Deploy stays `disabled={!dirty || busy}`.
  Check is `disabled` when `busy` OR both panes are empty (nothing to
  compile — avoids a vacuous "No syntax errors").
- Warnings: shown inline, included in the status summary, do NOT set
  `hasError`, do NOT block deploy.

### Status region copy (reuse the existing region; no toast)
- Blocked: `Can't deploy — N errors` — **combined total across both
  panes**; the inline gutter markers show which pane. (260px region, so no
  per-pane breakdown.)
- Clean check: `No syntax errors`.
- Warnings only: `No errors — N warnings`.

## Left to the builder

- Whether the orchestration lives in a hook or inline in Editor.
- Exact stale-marker clearing mechanism (editor-side vs parent-side).
- `to` offset heuristic for the underline (single char vs to line end).
- Whether Check sits left of Deploy or after Restart in the toolbar.
- Exact plural/singular copy for the error/warning counts.
