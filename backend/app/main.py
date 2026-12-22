import os
import re
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from . import errors, store
from .routers import admin, auth, helpers, jobs, orders, products, users

TAGS = [{"name": n, "description": d} for n, d in [
    ("admin", "Reset, seed info and defect toggles"), ("auth", "Login/logout/me"),
    ("products", "Catalogue CRUD with ETag/If-Match"), ("cart", "Shopping cart"),
    ("orders", "Orders and state machine"), ("users", "User administration (admin)"),
    ("jobs", "Time-driven async jobs"), ("helpers", "Deterministic test helpers"), ("health", "Health")]]

app = FastAPI(title="Automation SUT Backend", version=store.VERSION, openapi_tags=TAGS,
              description="Safe, deterministic, resettable System Under Test. Demo data only.")
errors.install(app)

_RID = re.compile(r"^[A-Za-z0-9._-]{1,128}$")


@app.middleware("http")
async def errors_and_security_headers(request: Request, call_next):
    try:
        response = await call_next(request)
    except Exception as exc:  # unhandled -> envelope 500
        response = errors.server_error_response(request, exc)
    if not store.defect("security_headers_missing"):  # DEFECT security_headers_missing
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        if request.url.path.startswith("/api/v1/auth"):
            response.headers.setdefault("Cache-Control", "no-store")
    return response


DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173",
                        "http://localhost:4173", "http://127.0.0.1:4173"]


def cors_origins() -> list[str]:
    """Default dev/preview origins plus optional comma-separated CORS_ORIGINS extension."""
    extra = [o.strip().rstrip("/") for o in os.environ.get("CORS_ORIGINS", "").split(",")]
    out = list(DEFAULT_CORS_ORIGINS)
    out += [o for o in extra if o and o != "*" and o not in out]
    return out


app.add_middleware(
    CORSMiddleware, allow_origins=cors_origins(),
    allow_methods=["*"], allow_headers=["*"],
    expose_headers=["X-Request-ID", "ETag", "Retry-After", "Content-Disposition",
                    "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset",
                    "Location", "X-Simulated-Status"])


@app.middleware("http")
async def request_id(request: Request, call_next):
    rid = request.headers.get("x-request-id", "")
    rid = rid if _RID.match(rid) else str(uuid.uuid4())
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    return response


def _health():
    return {"status": "ok", "version": store.VERSION, "uptime_s": round(time.time() - store.STARTED, 3)}


app.add_api_route("/health", _health, tags=["health"], summary="Health (root)")
app.add_api_route("/api/v1/health", _health, tags=["health"], summary="Health")

for r in (admin.router, auth.router, products.router, orders.cart_router, orders.router,
          users.router, jobs.router, helpers.router):
    app.include_router(r, prefix="/api/v1")
