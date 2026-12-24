# Master Plan — Nocturne Web Modernization

| Phase | Scope | Status |
| --- | --- | --- |
| Phase 1 | Quality gate & Shape 2 scaffolding (`AGENTS.md`, `plans/`, `pnpm test`, CI) | Done |
| Phase 2 | Worker hardening & playback reliability (CORS, `ytmClient`, `webEngine`, Media Session, persistence) | Done |
| Phase 3 | Pure-web refactor & PWA (drop Tauri deps/chrome, split `webEngine.ts`, add `manifest.webmanifest`) | Done |
| Phase 4 | Auth & UI polish (OAuth expiry/refresh, OAuth vs cookie UX, motion/a11y polish) | Pending |

## Decisions

- `DEC-001`: Pure web, Cloudflare Workers only, YouTube IFrame primary + HTML5 Audio fallback, Google OAuth primary + optional YTM cookie.
