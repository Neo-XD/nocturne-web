# Project State

**Shape:** 2 — sequential sessions across agents/accounts

**Read first; the only status authority.** Present tense: what is true now and what is in flight.
Stay under 300 lines; move closed history to `plans/ARCHIVE.md`.

---

## Active now

Phases 1, 2, and 3 are complete and passing `pnpm check` (0 errors), `pnpm test` (10/10), and `pnpm build`. Next up: Phase 4 (Auth & UI polish).

---

## Initiatives

| Initiative | Plan | Status |
| --- | --- | --- |
| Pure-web YTM player modernization | `plans/MASTER_PLAN.md` | Active (Phases 1–3) |

---

## Facts that bite

- `src/lib/ytmClient.ts` is the single source of truth for YTM InnerTube headers (`X-YouTube-Client-Name`, `X-YouTube-Client-Version`, `Origin`, `Referer`, `User-Agent`) imported by `src/worker.ts`, `src/lib/ytmusic.ts`, and `vite.config.ts`.
- `vite.config.ts` requires explicit `.ts` extension when importing `./src/lib/ytmClient.ts` to avoid Vite's `configLoader: 'native'` warning.
- `getApiBaseUrl()` returns `''` (same-origin) so `vite dev` hits the local `/api/ytm` proxy and Cloudflare Workers hits itself.
- `src/worker.ts` enforces an origin allowlist on `/api/*` and `OPTIONS` (same-origin, `nocturne-web.amritanshu-praveen.workers.dev`, and `localhost`/`127.0.0.1` any port) and returns `403` for disallowed origins.
- `src/lib/api.ts` listeners expect `{ position }` / `{ duration }` (also accepting raw numbers) and `{ message }` for `playback-error`.
- `src/lib/webEngine.ts` persists `{ queue, now, position, duration, volume }` under `localStorage` key `nocturne_player_state_v1` (capped at 200 items, position throttled to 3s).
- On Windows PowerShell, `pnpm install` must run outside the sandbox; `pnpm check`, `pnpm test`, and `pnpm build` run fine inside the sandbox once `node_modules` is populated.
- `vite.config.ts` must proxy `/api/stream` (to the worker) and use `Referrer-Policy: strict-origin-when-cross-origin`; `no-referrer` causes YouTube IFrame embeds to reject origin checks and fall back to `/api/stream`.
- Existing `src/lib/*.check.ts` files run directly with `node --experimental-strip-types` via `scripts/run-checks.mjs` (`pnpm test`).

---

## Frozen constants

| Constant | Value | Why it is frozen |
| --- | --- | --- |
| `MAX_PERSISTED_QUEUE_ITEMS` | 200 | Caps `nocturne_player_state_v1` below browser `localStorage` quota |
| `POSITION_PERSISTED_INTERVAL_MS` | 3000 | Avoids writing `localStorage` at the 4 Hz ticker rate |

---

## Known-broken / accepted

- `svelte-check` reports 19 pre-existing a11y/Svelte warnings in UI components (`LyricSelectorModal.svelte`, `Sidebar.svelte`, etc.); Phase 4 addresses UI polish.
- Cloudflare Workers types (`@cloudflare/workers-types`) are not installed; `src/worker.ts` uses a minimal structural `AssetsBinding` type for `env.ASSETS`.
