## Project Context

**Nocturne Web**: A pure-web YouTube Music player built with SvelteKit 5 (SPA mode, runes) and deployed on Cloudflare Workers. It uses the YouTube IFrame Player as its primary playback engine with an HTML5 `<audio>` fallback routed through `/api/stream`, proxies InnerTube requests through `/api/ytm`, and supports Google OAuth plus optional YTM cookie auth for library and write access.

Stack: SvelteKit 5, Svelte 5 runes, TypeScript 6, Tailwind CSS v4, Vite 8, Cloudflare Workers (wrangler), pnpm.

**Active development (as of 2026-12-24):** Pure-web refactor in progress; no breaking-change freeze yet.

---

## Where things are

| Need | Read |
|---|---|
| What is true now, what bites | `plans/PROJECT_STATE.md`: read first, by section, never whole |
| How to write code, commits and PRs | `CODING_STANDARDS.md`: before coding |
| Why it is built this way | `plans/decisions/` |
| The current plan and its tasks | `plans/MASTER_PLAN.md` |

## Rules on every turn

- **A documented project decision beats a rule here or in `CODING_STANDARDS.md`.** Record the override in this file.
- **The `**Shape:**` line in `plans/PROJECT_STATE.md` sets the process:** `2` sequential sessions across agents/accounts (uses `MASTER_PLAN.md`, `tasks/`, and `completed/` handoffs).
- **Match process to task size.** About three files or fewer, no architectural decision, clear acceptance: implement and gate. Plans, task files and handoffs are for multi-phase or cross-cutting work.
- **Quality gate, in order:** `pnpm check` -> `pnpm test` -> `pnpm build`. Only 0 errors counts; fix causes rather than suppressing them.
- **Finish with real output.** Run the gate on finished work and paste verbatim output in `plans/completed/<TASK-ID>.md` for multi-phase tasks. Never report a remembered result.
- **Write facts down the moment you learn them** in `plans/PROJECT_STATE.md` under "Facts that bite", one line, no permission needed. If that file is wrong, fix it in the same change and cite the proof.
- **Keep `PROJECT_STATE.md` under 300 lines:** present tense only; closed work moves to `plans/ARCHIVE.md`.
- **Comments are one line and explain why.** No task ids, branch names or dates in source.
- **Commits are one line:** `type(scope): description`, no body, no `Co-Authored-By` or AI trailer. Run `git status` first and commit only the feature.
- **Edit this file only when the user says, in the current session: "you have permission to edit AGENTS.md."**
