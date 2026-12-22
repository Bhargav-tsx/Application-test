# Architecture memory

Last verified against repo: 2026-12-22.

- **Application:** Target Shop — a System Under Test (SUT) for an Automation Platform (has seedable defects).
- **Frontend:** React 19, Vite 8, react-router-dom 7 `HashRouter` (tests use MemoryRouter), JavaScript, vitest + Testing Library (jsdom), oxlint.
  - Layout: `src/{api,context,pages,components,hooks,utils,test}`.
  - Auth token in `localStorage` key `ts_token`. API base `VITE_API_URL`, default `http://localhost:8100/api/v1` (`src/api/client.js`).
- **Backend:** FastAPI, Python 3.13, in `backend\`: `app/main.py`, `store.py` (in-memory, thread-safe), `routers/`, `errors.py`, `deps.py` (auth). Venv `backend\.venv`. Port 8100, single worker (state is per-process).
- **Persistence:** none; in-memory store, resettable via admin reset.
- **Auth:** opaque tokens, roles (admin routes need admin), lockout on the 6th consecutive failed login -> 423 `account_locked`. Reset keeps tokens of surviving enabled users.
- **Error envelope:** `{error:{code,message,details}}`.
- **CORS:** defaults 5173 and 4173 (localhost + 127.0.0.1); extend via comma-separated `CORS_ORIGINS`.
- **Defects:** 10 toggles, all off by default. `POST /api/v1/admin/defects` body `{enabled, defects[]}`.
- **Cart:** `GET /api/v1/cart` returns flat lines.
- **Docs:** `docs/TARGET_APP_SCENARIOS.md`, `docs/PROJECT_RUNBOOK.md`.
- **Commands:** `npm run dev:all` (api+web via concurrently), `npm test`, `npm run lint`, `npm run build`; backend `pytest` from `backend\` with the venv.
- **Test counts (2026-12-22):** vitest 53 (derived from test files incl. it.each expansion), backend pytest 53 (static count, matches runbook).

## Frontend redesign (2026-12-22)
- Styles in `src/styles` (tokens/base/layout/components).
- `PreferencesContext` holds theme and reduce-motion. `CommandPalette` = base-ui Dialog + cmdk; deps `@base-ui/react`, `cmdk`.
- New testids: `theme-toggle`, `command-trigger`, `menu-toggle` (testid set 234 -> 246, superset).
- Token helpers in `src/api/client.js` tolerate blocked localStorage (memory fallback).
- Test counts now: vitest 75, pytest 53.
- Browser runtime tests: Playwright in `%TEMP%\ts-pw` (outside repo).

## Stable conventions
- Backend routes/schemas are the contract source of truth; frontend adapts to them.
- Dev web server uses `--strictPort` 5173.

## Current architecture decisions
- See `decisions.md`.
