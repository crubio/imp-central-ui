# Syntax Checking Before Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gate Deploy on a clean Squirrel compile — syntax-check both panes via `/v5/utilities/syntax_check`, block deploy on errors, and render diagnostics inline in the editor, with a manual Check action.

**Architecture:** A dedicated `authedFetch` in the API client (shares the existing 401→refresh→retry but returns the raw `Response` without throwing) powers `utilitiesApi.syntaxCheck`, which treats 204 as clean and 400 as line-level diagnostics. `CodeEditor` gains a `diagnostics` prop rendered via `@codemirror/lint`. The Editor orchestrates both panes on Deploy (block on error) and on a new Check button.

**Tech Stack:** React 19, TypeScript 7, Vite, TanStack Query v5, CodeMirror 6 (+ new `@codemirror/lint`), webTUI CSS. No test runner.

**Spec:** `docs/superpowers/specs/2026-12-04-syntax-check-design.md`

## Global Constraints

- **No test framework.** Verification for every task is: `npm run build` (`tsc -b && vite build`) exits 0, `npm run lint` (oxlint) exits 0, and the stated visual check in `npm run dev`. Do NOT add a test runner. Known pre-existing lint warnings live in `AuthContext.tsx`, `CodeEditor.tsx`, `Editor.tsx`, `Logs.tsx` — introduce no NEW ones.
- **webTUI + plain CSS for chrome; no external UI-component library.** `@codemirror/lint` IS permitted — it is an official `@codemirror/*` editor package, same family as the existing `@codemirror/lang-javascript`.
- **Vocabulary fixed:** "Deploy" (never "Promote"/"Build"). New action labeled **"Check"**. Reuse the existing toolbar status region; NO toast system.
- **syntax_check contract (confirmed live):** `POST ${BASE}/utilities/syntax_check`, `Content-Type: application/vnd.api+json`, body `{ data: { type: 'device_code' | 'agent_code', attributes: { code } } }`. 204 = clean; 400 = `errors[0].meta[]` of `{ row (1-based), column (1-based), text, type: 'error'|'warning', file }`.
- **Errors block deploy; warnings do not.** `hasError = any diagnostic severity === 'error'`.

## Review Focus

- **Token expires mid-session** → `syntaxCheck` must go through the 401→refresh→retry path (via `authedFetch`), not surface a stale-token 401 as a check failure. (Task 1 verify.)
- **400 compilation result** → must be parsed into diagnostics and returned, NOT thrown as an error (it is an expected outcome). (Task 2 verify.)
- **Empty pane** → skipped (no call); both-empty → Check disabled; never a spurious diagnostic. (Task 2 + Task 4 verify.)
- **Stale markers after an edit** → diagnostics for a pane must clear when that pane's content changes, so markers never point at code the user already fixed. (Task 3 + Task 4 verify.)
- **row/column → document offset** → off-by-one or out-of-range (row past EOF, column past line end) must clamp, not throw or mis-place the underline. (Task 3 verify.)

---

### Task 1: `authedFetch` in the API client

**Files:**
- Modify: `src/api/client.ts`

**Interfaces:**
- Consumes: existing `getToken()`, the private `refreshAccessToken()`, `clearTokens()`, and `BASE` already in `client.ts`.
- Produces: `export async function authedFetch(path: string, init?: RequestInit): Promise<Response>` — prepends `BASE`, attaches `Authorization: Bearer <token>`, and on a 401 runs the SAME refresh-and-retry as `request()`; returns the raw `Response` (never throws on non-2xx; still throws on transport failure / failed refresh exactly as `request()` does). Does NOT set `Content-Type` (caller's `init.headers` decides).

- [ ] **Step 1: Implement `authedFetch`** in `src/api/client.ts` — factor the token-attach + 401→`refreshAccessToken()`→retry logic (currently inside `request()`) so it returns the `Response` without the `!res.ok` throw and without the 204/json parsing. Merge caller `init.headers` over the auth header. Keep `request()` behavior unchanged (it may call `authedFetch` internally and keep its own ok/204/json handling, or stay as-is — builder's call, but no behavior change to existing callers).

- [ ] **Step 2: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0, no new warnings.

- [ ] **Step 3: Verify refresh parity** — confirm by reading that `authedFetch`'s 401 branch calls the same `refreshAccessToken()` and retries once, matching `request()`. (No runtime test — note the line references in the commit/report.)

- [ ] **Step 4: Commit**

```bash
git add src/api/client.ts
git commit -m "feat(api): add authedFetch raw-Response helper with refresh-retry"
```

---

### Task 2: `syntaxCheck` utility API

**Files:**
- Create: `src/api/utilities.ts`

**Interfaces:**
- Consumes: `authedFetch` (Task 1).
- Produces:

```ts
export interface SyntaxDiagnostic {
  line: number        // from meta.row (1-based)
  column: number      // from meta.column (1-based)
  message: string     // from meta.text
  severity: 'error' | 'warning'   // from meta.type
  target: 'device_code' | 'agent_code'
}
export const utilitiesApi = {
  // [] when clean (204); parsed diagnostics when 400; throws on other non-2xx / transport
  syntaxCheck: (target: 'device_code' | 'agent_code', code: string) => Promise<SyntaxDiagnostic[]>
}
```

- [ ] **Step 1: Implement `syntaxCheck`** — `authedFetch('/utilities/syntax_check', { method: 'POST', headers: { 'Content-Type': 'application/vnd.api+json' }, body: JSON.stringify({ data: { type: target, attributes: { code } } }) })`. On `res.status === 204` return `[]`. On `res.status === 400` parse the body, map `errors[0].meta` → `SyntaxDiagnostic[]` (`row`→`line`, `column`→`column`, `text`→`message`, `type`→`severity`, carry `target`); treat a 400 with no parsable `meta` as `[]`. On any other non-ok status throw `Error(errors[0].detail ?? 'HTTP <status>')`.

- [ ] **Step 2: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0, no new warnings.

- [ ] **Step 3: Commit**

```bash
git add src/api/utilities.ts
git commit -m "feat(api): add syntaxCheck utility returning line-level diagnostics"
```

---

### Task 3: `CodeEditor` inline diagnostics

**Files:**
- Modify: `src/components/CodeEditor.tsx`, `package.json` (add `@codemirror/lint`)

**Interfaces:**
- Consumes: nothing from prior tasks.
- Produces: `CodeEditor` gains an optional prop
  `diagnostics?: EditorDiagnostic[]` where
  `interface EditorDiagnostic { line: number; column: number; message: string; severity: 'error' | 'warning' }`
  (line/column 1-based). Markers for a pane clear automatically when its content changes.

- [ ] **Step 1: Add the dependency** — `npm install @codemirror/lint`. Confirm it resolves a 6.x version compatible with the existing CodeMirror 6 setup.

- [ ] **Step 2: Add the lint extension + diagnostics prop** in `src/components/CodeEditor.tsx` — include `lintGutter()` and the `lint` field in the editor `extensions`. Add the `diagnostics` prop. In a `useEffect` keyed on `diagnostics`, convert each `EditorDiagnostic` to a CodeMirror `Diagnostic`: `const lineInfo = view.state.doc.line(Math.min(line, view.state.doc.lines))`, `from = Math.min(lineInfo.from + (column - 1), lineInfo.to)`, `to = Math.min(from + 1, lineInfo.to)`, `severity`, `message`; dispatch `setDiagnostics(view.state, converted)`. Clamp `line`/`column` so an out-of-range value never throws.

- [ ] **Step 3: Clear stale markers on edit** — in the existing `updateListener`, when `update.docChanged`, dispatch `setDiagnostics(view.state, [])` (so markers vanish the moment the user edits). Keep the existing `onChange` call.

- [ ] **Step 4: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0, no new warnings.

- [ ] **Step 5: Visual verification** — Run `npm run dev`, open a group's editor, and (temporarily, or via Task 4 once wired) pass a diagnostic like `{ line: 1, column: 5, message: 'test', severity: 'error' }`: a gutter marker + underline appears at line 1 col 5, hover shows "test", and typing in that pane clears it.

- [ ] **Step 6: Commit**

```bash
git add src/components/CodeEditor.tsx package.json package-lock.json
git commit -m "feat(editor): render inline diagnostics via @codemirror/lint"
```

---

### Task 4: Wire Check + deploy gating in the Editor

**Files:**
- Modify: `src/pages/Editor.tsx`

**Interfaces:**
- Consumes: `utilitiesApi.syntaxCheck` / `SyntaxDiagnostic` (Task 2); `CodeEditor`'s `diagnostics` prop / `EditorDiagnostic` (Task 3); existing `handleDeploy`, `dirty`, `busy`, status region, `deviceCode`/`agentCode`.

- [ ] **Step 1: Orchestration helper** — add an async `runSyntaxCheck(): Promise<{ diagnostics: SyntaxDiagnostic[]; hasError: boolean }>` (inline in Editor or a small `src/hooks/useSyntaxCheck.ts` — builder's call). Calls `utilitiesApi.syntaxCheck('device_code', deviceCode)` and `('agent_code', agentCode)` only for NON-empty panes (run concurrently), concatenates results, `hasError = any severity === 'error'`.

- [ ] **Step 2: Diagnostics state + pane routing** — add `checking` boolean state and `diagnostics: SyntaxDiagnostic[]` state. Pass to the two `CodeEditor`s filtered by `target`: device pane gets `diagnostics.filter(d => d.target === 'device_code')` mapped to `EditorDiagnostic` (drop `target`), agent pane likewise. Include `checking` in `busy`.

- [ ] **Step 3: Gate Deploy** — change `handleDeploy` to first `setChecking(true)`, run `runSyntaxCheck()`, store diagnostics; if `hasError`, set status `Can't deploy — N errors` (combined count) and RETURN without POSTing; else clear diagnostics and proceed with the existing `createDeployment.mutateAsync(...)` path. Always `setChecking(false)` in a finally.

- [ ] **Step 4: Check button** — add a `Button variant="default"` labeled **Check** in the toolbar, `disabled={busy || (!deviceCode && !agentCode)}`. On click: run `runSyntaxCheck()`, store diagnostics, set status `No syntax errors` (clean), `No errors — N warnings` (warnings only), or `N errors` (errors present). Never POSTs.

- [ ] **Step 5: Verify build and lint** — Run: `npm run build && npm run lint`. Expected: both exit 0, no new warnings.

- [ ] **Step 6: Visual verification** — Run `npm run dev`:
  - Type invalid Squirrel (e.g. `function f( {`) in the device pane → **Check** → inline error at the spot + status shows the error count; **Deploy** is blocked (no new history row) and shows `Can't deploy — N errors`.
  - Fix the code → markers clear on edit → **Deploy** succeeds (201, new history row).
  - Valid code → **Check** → `No syntax errors`, no markers.
  - Both panes empty → **Check** disabled.
  - Agent pane error → marker appears in the agent pane, device pane clean.

- [ ] **Step 7: Commit**

```bash
git add src/pages/Editor.tsx
git commit -m "feat(deploy): syntax-check gating and Check action in editor"
```
