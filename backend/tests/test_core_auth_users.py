import time

from app import store
from conftest import defects, hdr, login


def test_health_and_request_id(c):
    for p in ("/health", "/api/v1/health"):
        r = c.get(p)
        assert r.status_code == 200 and r.json()["status"] == "ok"
        assert {"version", "uptime_s"} <= set(r.json())
    assert c.get("/health", headers={"X-Request-ID": "abc-1"}).headers["x-request-id"] == "abc-1"
    assert len(c.get("/health").headers["x-request-id"]) > 10


def test_error_envelopes(c):
    r = c.get("/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
    assert "x-request-id" in r.headers
    r = c.delete("/health")
    assert r.status_code == 405 and r.json()["error"]["code"] == "method_not_allowed"
    r = c.post("/api/v1/auth/login", json={})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"


def test_cors_and_security_headers(c):
    r = c.options("/api/v1/health", headers={"Origin": "http://localhost:5173",
                                             "Access-Control-Request-Method": "GET"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"
    r = c.get("/health", headers={"Origin": "http://127.0.0.1:5173"})
    assert "ETag" in r.headers["access-control-expose-headers"]
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-frame-options"] == "SAMEORIGIN"
    assert c.get("/api/v1/health", headers={"Origin": "http://evil.test"}).headers.get(
        "access-control-allow-origin") is None


def test_reset_and_seed_info(c, admin):
    c.post("/api/v1/products", json={"sku": "ZZZ-1", "name": "n", "price": 1, "category": "c"}, headers=admin)
    assert c.post("/api/v1/admin/reset").json() == {"status": "reset"}
    info = c.get("/api/v1/admin/seed-info").json()
    assert info["counts"]["products"] == 30 and len(info["product_skus"]) == 30
    assert {u["username"] for u in info["users"]} == {"admin", "user", "disabled"}
    assert c.get("/api/v1/products?page_size=100").json()["total"] == 30


def test_defects_admin_only(c, user, admin):
    assert c.get("/api/v1/admin/defects").status_code == 401
    assert c.get("/api/v1/admin/defects", headers=user).status_code == 403
    r = c.get("/api/v1/admin/defects", headers=admin).json()["defects"]
    assert len(r) == 10 and not any(d["enabled"] for d in r)
    assert c.post("/api/v1/admin/defects", json={"enabled": True, "defects": ["nope"]},
                  headers=admin).status_code == 422
    r = c.post("/api/v1/admin/defects", json={"enabled": True}, headers=admin).json()["defects"]
    assert all(d["enabled"] for d in r)
    c.post("/api/v1/admin/reset")
    assert not any(store.S.defects.values())


# ------------------------------------------------------------ auth
def test_login_me_logout(c):
    r = c.post("/api/v1/auth/login", json={"username": "user", "password": "User123!"})
    body = r.json()
    assert r.status_code == 200 and body["token_type"] == "bearer" and body["expires_in"] == 3600
    assert body["user"]["role"] == "user" and r.headers["cache-control"] == "no-store"
    h = hdr(body["access_token"])
    assert c.get("/api/v1/auth/me", headers=h).json()["username"] == "user"
    assert c.post("/api/v1/auth/logout", headers=h).status_code == 204
    assert c.get("/api/v1/auth/me", headers=h).status_code == 401


def test_auth_failures(c):
    assert c.post("/api/v1/auth/login", json={"username": "user", "password": "bad"}).status_code == 401
    assert c.post("/api/v1/auth/login", json={"username": "disabled", "password": "Disabled123!"}
                  ).json()["error"]["code"] == "account_disabled"
    assert c.post("/api/v1/auth/login", json={"username": "u", "password": "p", "expires_in": 0}
                  ).status_code == 422
    assert c.get("/api/v1/auth/me").status_code == 401
    assert c.get("/api/v1/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_token_expiry(c):
    t = login(c, "user", expires_in=2)
    base = time.time()
    store.clock = lambda: base + 5
    r = c.get("/api/v1/auth/me", headers=hdr(t))
    assert r.status_code == 401 and r.json()["error"]["code"] == "token_expired"


def test_lockout_and_reset(c):
    bad = {"username": "user", "password": "x"}
    assert [c.post("/api/v1/auth/login", json=bad).status_code for _ in range(5)] == [401] * 5
    r = c.post("/api/v1/auth/login", json={"username": "user", "password": "User123!"})
    assert r.status_code == 423
    c.post("/api/v1/admin/reset")
    assert c.post("/api/v1/auth/login", json={"username": "user", "password": "User123!"}).status_code == 200


def test_lockout_resets_on_success(c):
    for _ in range(4):
        c.post("/api/v1/auth/login", json={"username": "user", "password": "x"})
    login(c, "user")
    for _ in range(4):
        assert c.post("/api/v1/auth/login", json={"username": "user", "password": "x"}).status_code == 401


def test_defect_login_no_lockout(c, admin):
    defects(c, admin, True, "login_no_lockout")
    for _ in range(8):
        c.post("/api/v1/auth/login", json={"username": "user", "password": "x"})
    assert c.post("/api/v1/auth/login", json={"username": "user", "password": "User123!"}).status_code == 200


# ------------------------------------------------------------ users
def test_users_admin(c, admin, user):
    assert c.get("/api/v1/users", headers=user).status_code == 403
    assert c.get("/api/v1/users").status_code == 401
    assert c.get("/api/v1/users", headers=admin).json()["total"] == 3
    new = {"username": "newbie", "password": "Passw0rd!!", "role": "user"}
    r = c.post("/api/v1/users", json=new, headers=admin)
    assert r.status_code == 201 and "password" not in r.json()
    uid = r.json()["id"]
    assert c.post("/api/v1/users", json=new, headers=admin).status_code == 409
    assert c.post("/api/v1/users", json={"username": "a", "password": "x"}, headers=admin).status_code == 422
    assert c.get(f"/api/v1/users/{uid}", headers=admin).json()["username"] == "newbie"
    assert c.get("/api/v1/users/999", headers=admin).status_code == 404


def test_disable_enable_user(c, admin):
    t = login(c, "user")
    assert c.post("/api/v1/users/2/disable", headers=admin).json()["disabled"] is True
    assert c.get("/api/v1/auth/me", headers=hdr(t)).status_code == 403
    assert c.post("/api/v1/auth/login", json={"username": "user", "password": "User123!"}).status_code == 403
    c.post("/api/v1/users/2/enable", headers=admin)
    assert c.get("/api/v1/auth/me", headers=hdr(t)).status_code == 200
    assert c.post("/api/v1/users/99/disable", headers=admin).status_code == 404


# ------------------------------------------------------------ security headers defect
def test_defect_security_headers(c, admin):
    defects(c, admin, True, "security_headers_missing")
    r = c.post("/api/v1/auth/login", json={"username": "user", "password": "User123!"})
    assert "x-content-type-options" not in r.headers and "x-frame-options" not in r.headers
    assert "cache-control" not in r.headers
