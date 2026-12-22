from app import main, store
from conftest import hdr, login


def test_reset_preserves_valid_tokens_and_clears_rest(c):
    tok = login(c, "admin")
    utok = login(c, "user")
    admin = hdr(tok)
    c.post("/api/v1/admin/defects", json={"enabled": True, "defects": ["sort_broken"]}, headers=admin)
    # a user created later: its token must be dropped
    r = c.post("/api/v1/users", json={"username": "later", "password": "Later123!", "role": "user"},
               headers=admin)
    assert r.status_code in (200, 201), r.text
    ltok = login(c, "later", "Later123!")

    assert c.post("/api/v1/admin/reset").status_code == 200

    assert c.get("/api/v1/auth/me", headers=admin).status_code == 200
    assert c.get("/api/v1/auth/me", headers=hdr(utok)).status_code == 200
    assert c.get("/api/v1/auth/me", headers=hdr(ltok)).status_code == 401
    assert not any(store.S.defects.values())
    assert set(store.S.tokens) == {tok, utok}


def test_reset_drops_tokens_of_disabled_user():
    store.S.tokens["t-dis"] = {"user_id": 3, "expires_at": store.clock() + 100}
    store.S.tokens["t-ok"] = {"user_id": 1, "expires_at": store.clock() + 100}
    store.reset()
    assert "t-dis" not in store.S.tokens and "t-ok" in store.S.tokens


def test_cors_allows_preview_origins(c):
    for origin in ("http://localhost:4173", "http://127.0.0.1:4173", "http://localhost:5173"):
        r = c.get("/api/v1/health", headers={"Origin": origin})
        assert r.headers.get("access-control-allow-origin") == origin
    r = c.get("/api/v1/health", headers={"Origin": "http://evil.test"})
    assert "access-control-allow-origin" not in r.headers


def test_cors_expose_headers(c):
    r = c.get("/api/v1/health", headers={"Origin": "http://localhost:4173"})
    exposed = r.headers["access-control-expose-headers"].lower()
    for h in ("x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset", "location",
              "x-simulated-status", "x-request-id", "etag", "retry-after"):
        assert h in exposed


def test_cors_origins_env_extension(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "http://example.test:3000/, http://other.test ,*")
    origins = main.cors_origins()
    assert "http://example.test:3000" in origins and "http://other.test" in origins
    assert "*" not in origins and "http://localhost:4173" in origins
