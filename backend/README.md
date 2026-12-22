# Backend (System Under Test) – FastAPI, Python 3.13

Safe, deterministic, resettable demo API for the Automation Platform. In-memory only; demo data only.

## Setup (from repo root `c:\react-projects\new app`)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

## Run (port 8100)
```powershell
cd backend
.venv\Scripts\python -m uvicorn app.main:app --port 8100
```
- Health: http://localhost:8100/health  ·  Docs: http://localhost:8100/docs  ·  OpenAPI: /openapi.json
- CORS allows http://localhost and http://127.0.0.1 on ports 5173 (dev) and 4173 (preview); extend with comma-separated env `CORS_ORIGINS` (`*` ignored). Exposed headers: X-Request-ID, ETag, Retry-After, Content-Disposition, X-RateLimit-Limit/Remaining/Reset, Location, X-Simulated-Status.

## Test
```powershell
cd backend
.venv\Scripts\python -m pytest -q
```

## Reset between runs
`POST http://localhost:8100/api/v1/admin/reset` → `{"status":"reset"}` (reseeds data; clears lockouts, jobs, uploads,
defects, rate-limit and flaky counters). Open by design for test isolation.

Layout: `app/main.py` (app, middleware), `store.py` (state + lock + seed + defect catalog), `errors.py`
(error envelope), `deps.py` (auth), `routers/*`. Scenarios and defects: `docs/TARGET_APP_SCENARIOS.md`.
