# Project Runtime Runbook

## Project identity
- Application name: new-app ("Target Shop", the System Under Test for the Automation Platform)
- Stack / framework: React 19 + Vite 8 frontend (JavaScript, react-router-dom 7, hash routes) + FastAPI backend (Python 3.13, in-memory data)
- Package managers: npm (frontend), pip + venv at `backend\.venv` (backend)
- Runtime versions: Node v26.13.0, npm 11.4.2, Python 3.13
- Ports: frontend 5173, backend 8100
- Main entry points: `index.html` -> `src/main.jsx`; backend `backend\app\main.py` (`app.main:app`)
- Related docs: `backend\README.md`, `docs\TARGET_APP_SCENARIOS.md` (API + UI scenarios, defects)

## Prerequisites
- Required local services: none external (backend data is in-memory; no database)
- Environment variables (names only; never commit values): `VITE_API_URL` (optional; frontend API base, default `http://localhost:8100/api/v1`)
- Safe local/test credentials source: seeded demo users in `docs\TARGET_APP_SCENARIOS.md`
  - admin / Admin123! (admin)
  - user / User123! (user)
  - disabled / Disabled123! (login returns 403 `account_disabled`)
- Test data / fixtures: 30 products, 6 orders, seeded on startup and by reset
- External integrations and how to stub/sandbox them: none

## Commands
Run from the repo root `c:\react-projects\new app` unless stated. PowerShell 5.1: chain with `;`, not `&&`.

- Install dependencies (approval may be required):
  - `npm install`
  - `python -m venv backend\.venv`
  - `backend\.venv\Scripts\python -m pip install -r backend\requirements.txt`
    (requirements: fastapi, uvicorn, pydantic, python-multipart, pytest, httpx)
- Build (frontend): `npm run build`
- Start both (API + web): `npm run dev:all` (uses `concurrently`; runs `dev:api` and `dev:web`)
- Start individually:
  - API: `npm run dev:api` (= `cd backend && .venv\Scripts\python -m uvicorn app.main:app --port 8100`)
  - Web: `npm run dev:web` (= `vite --port 5173 --strictPort`)
- Start production-like frontend: `npm run build` then `npm run preview`
- Stop servers: by specific PID only (never by process name). Find the PID:
  - `Get-NetTCPConnection -LocalPort 8100 -State Listen | Select-Object LocalPort,OwningProcess`
  - `Get-NetTCPConnection -LocalPort 5173 -State Listen | Select-Object LocalPort,OwningProcess`
  - then `Stop-Process -Id <PID>` (or Ctrl+C in the terminal that started it). Under `dev:all` / uvicorn the listening PID may be a child; confirm it owns the port before stopping.
- Unit tests (frontend, Vitest + jsdom): `npm test` (= `vitest run`)
- Backend tests (pytest): `cd backend; .venv\Scripts\python -m pytest -q`
- Integration tests: none separate beyond the above
- Lint: `npm run lint` (oxlint; frontend only)
- Typecheck: not configured (JavaScript)

## Runtime checks
- Health/readiness URLs:
  - http://localhost:8100/health -> 200 `{status:"ok",version,uptime_s}`
  - http://localhost:8100/api/v1/health -> 200 same shape
  - http://localhost:5173 -> 200 (HTML shell)
- Main UI URL: http://localhost:5173 (hash routes, e.g. `/#/products`). API docs: http://localhost:8100/docs
- Reset before each run: `Invoke-RestMethod -Method Post http://localhost:8100/api/v1/admin/reset` -> `{status:"reset"}`.
  Safe (in-memory demo data only); no approval needed. Reseeds data, clears lockouts, jobs, uploads, defects, rate-limit and flaky counters.
- Test user flows (details and selectors in `docs\TARGET_APP_SCENARIOS.md`):
  - Login: `POST /api/v1/auth/login` admin/Admin123! -> 200 token; UI `#/login` stores `ts_token`, redirects to `#/products`
  - CRUD: products create (201) / read / PATCH / DELETE (admin, 204); cart add/update/remove; order create (201) and transitions
  - Error codes: bad login 401; lockout: 5 bad attempts return 401, the 6th returns 423 (even with the correct password while locked), disabled -> 403, validation 422, missing 404, duplicate SKU 409, `If-Match` mismatch 412, `/status/{code}`, `/limited` 6th call 429, `/flaky`
  - Upload: `POST /api/v1/upload` multipart `file` (png/jpeg/pdf/txt/csv, <=1 MB) -> 201; >1 MB 413; wrong type 415; UI `#/upload`
  - Async job: `POST /api/v1/jobs {"type":"report","duration_s":3}` -> 202, poll `GET /api/v1/jobs/{id}` queued -> running -> completed; UI `#/jobs` progress bar
  - UI checkout validation: log in, add to cart, `#/cart` -> `#/checkout`; step 1 rules (name 2-60, valid email, postal code exactly 5 digits), step 2 terms checkbox, step 3 submit; country `XX` yields a server error shown in `checkout-error`
- Expected visible/API result: per `docs\TARGET_APP_SCENARIOS.md`
- Negative/error flow: see error-codes bullet above; error envelope `{"error":{"code","message","details"}}`
- Logs location / command: terminal output of `dev:api` / `dev:web` (`dev:all` prefixes lines with `api` / `web`); responses carry `X-Request-ID`
- Cleanup procedure: reset via the admin endpoint; stop servers by PID; delete `dist\` if produced and not needed

## Safety
- Confirm all commands target local/test environment: yes, localhost only
- Prohibited commands: publishing to npm, deploying, `npm audit fix --force`, killing processes by name, pointing tests at non-local hosts
- Database reset procedure: none (no database). `POST /api/v1/admin/reset` resets in-memory data; safe, no approval needed. It and `/admin/seed-info` are intentionally unauthenticated
- External side effects to disable: none
- Known limitations:
  - Data is lost on backend restart; state is shared across all clients, so run suites serially or reset between runs
  - Defects (`/api/v1/admin/defects`, admin token) are deliberately injected bugs, all off by default and after reset
  - CORS allows localhost/127.0.0.1 on ports 5173 and 4173, plus origins from env `CORS_ORIGINS` (comma-separated); exposes X-Request-ID, ETag, Retry-After, Content-Disposition, X-RateLimit-*, Location, X-Simulated-Status
  - A stale Vite dev server already on port 5173 makes `dev:all` log "Found another Vite dev process", and the web port is then served by the old process. Check first with `Get-NetTCPConnection -LocalPort 5173 -State Listen | Select-Object LocalPort,OwningProcess` and stop that PID with `Stop-Process -Id <PID>`
  - No typecheck; lint covers the frontend only

## Frontend design system notes
- New runtime deps: `@base-ui/react` 1.10.0 (command palette dialog), `cmdk` ^1.1.1 (palette list). No animation library: the `motion` dependency was removed and the nav active indicator is CSS-only. `sonner` and `@number-flow/react` were evaluated and deliberately not adopted (custom toast keeps testids/timing; NumberFlow throws in jsdom) (see `docs\TARGET_APP_SCENARIOS.md` "Design system notes").
- Styles: `src\styles\{tokens,base,layout,components}.css` (CSS variables; light/dark via `html[data-theme]`).
- Theme: toggle `theme-toggle`, stored in `localStorage ts_theme`, no flash (inline script in `index.html`).
- Reduced motion: OS setting, `?reduceMotion`, `localStorage ts_reduce_motion=1`, or `html[data-reduce-motion]`; any of these (including the OS setting and `?reduceMotion`) fully disables animation; recommended for UI automation.
- Command palette: Ctrl/Cmd+K. Mobile (<900px) navigation needs `menu-toggle` first; the drawer is a dialog at that width.
- `src\test\setup.js` stubs `matchMedia`, `ResizeObserver`, `scrollIntoView` for jsdom.

## Last verified
- Date: 2026-12-22 (targeted re-check)
- Runtime / OS: Windows, Node v26.13.0, Python 3.13, Microsoft Edge headless driven by Playwright (installed in %TEMP%\ts-pw, not in the repo)
- Person or agent: Runtime Tester agent
- Commands actually executed: `npm run lint` (0), `npm test` (75 passed), `npm run build` (0), backend pytest (53 passed), `dev:all` (no stale servers on 5173/8100), `POST /admin/reset`, browser flows; servers stopped by PID, data reset
- Result: PASS for the re-checked items: Admin "Reset data" refreshes the users table without reload (created user disappears, 3 seeded users remain, still on #/admin with ts_token kept); defect checkboxes match API state after reload (baseline and with slow_products on); `?reduceMotion` and `#/route?reduceMotion=1` set `html[data-reduce-motion]` and persist ts_reduce_motion=1, `?reduceMotion=off` clears it, `?reduceMotionX` and `?reduceMotionX=1&reduceMotion=false` do not set it; products/cart/checkout/dynamic-ui/admin at 375px in light and dark: correct h1, no horizontal overflow, no console errors. Earlier full pass (17 pages, 1280/375/320, defect toggles, upload, jobs, etc.) was not repeated in this re-check.
- Findings: both earlier findings are FIXED and confirmed (users table stale after Reset; `defects-panel` rendering checkboxes before state loaded: `defects-loading` now appears first and checkboxes only after load, also with `/admin/defects` delayed 1.5 s, checked state correct on first render). Benign noise: uvicorn on Windows logs `ConnectionResetError WinError 10054` from `_ProactorBasePipeTransport` when the browser closes connections; not an app defect.
- Not run: real external services (none exist); non-Edge browsers; 1280px/320px widths and the other 12 pages in this re-check
