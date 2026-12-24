# Coding standards

Read before writing code, a commit or a PR, and apply in full when reviewing a diff. A documented
project decision (`plans/decisions/`) or a rule in `AGENTS.md` beats anything here.

## 1. The dev flow

1. **Understand.** Restate the goal and read every caller of a shared symbol before changing it.
2. **Size it.** Three files or fewer with no design decision: implement directly. Larger work: plan first.
3. **Branch** off `main`, named for the change (`feat/pwa-manifest`, `fix/worker-cors`).
4. **Build in small steps** that keep the app compiling. Add or update `*.check.ts` tests with logic changes.
5. **Gate:** `pnpm check` -> `pnpm test` -> `pnpm build`.
6. **Self-review the diff** against section 8 before committing.
7. **Commit** atomically (section 6).

## 2. Code design

- **Simple first.** Abstract on the third repetition, not the first. No speculative flags or layers.
- **Deep modules.** Small interface over real behaviour; hide complexity behind clean seams.
- **One reason to change** per module and function.
- **Pure core, effects at the edges.** Keep parsers, queue logic, and color math free of DOM/network so `*.check.ts` tests run in plain Node.
- **One source of truth** for shared constants (e.g., `src/lib/ytmClient.ts`), config, and event shapes.
- **Type everything.** Avoid `any` in new code; use `?.`, `??`, and explicit payload types.
- **Handle errors specifically.** Never swallow failures silently without context or safe fallback.
- **Validate at the boundary** (localStorage restore, Worker request params, API responses).
- **Delete dead code** in the change that kills it.

## 3. Size limits

Guides that trigger a second look, not hard caps:

| Thing | Look again when it passes |
|---|---|
| Function | ~40 lines, 4 parameters, or 3 levels of nesting |
| File or module | ~400 lines |
| PR | ~400 changed lines, or more than one concern |

## 4. Comments and docs

- **One line, explaining why**, only when code would mislead a careful reader without it.
- **No workflow history in source:** no task ids, branch names, or dates.
- Update `plans/PROJECT_STATE.md` in the change that makes it stale.

## 5. Testing

- Logic modules carry co-located `src/lib/<name>.check.ts` self-checks executed by `pnpm test` (`node scripts/run-checks.mjs`).
- Deterministic: no real network calls or clocks in check files.
- Never skip or delete a failing check to make the suite pass.

## 6. Git and commits

- **One line:** `type(scope): description`, imperative, lower case, ~72 chars max, no body, no AI trailer.
- **Types:** `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style`, `revert`.
- One commit per piece of work. Run `git status` first; never commit secrets, `.env`, or build output.

## 7. Pull requests

Title in commit format. Body sections: `## What`, `## Why`, `## How it was tested` (verbatim gate output), `## Risk and rollback`. No AI attribution.

## 8. Review checklist

- **Correct:** handles edge cases and failure paths (empty queue, expired token, blocked stream).
- **Tested:** `*.check.ts` updated for logic changes; gate re-run on final code.
- **Clear:** small, focused modules and explicit event/API payload shapes.
- **Security:** CORS allowlisted, no secrets or raw cookies logged, inputs validated.
- **Scope:** nothing unrelated in the diff.

## 9. Stack notes (TypeScript, Svelte 5, Cloudflare Workers)

- Svelte 5 runes mode is enabled for all app files (`$state`, `$derived`, `$effect`, `$props`).
- Use relative `.ts` extensions when importing shared modules from `vite.config.ts` (for Vite native config loader compatibility).
- Prefer `export type` for type-only re-exports so `node --experimental-strip-types` and `svelte-check` both stay happy.
- Keep `src/worker.ts` free of Node-only globals; use Web Standard APIs (`fetch`, `crypto.subtle`, `AbortSignal`).
