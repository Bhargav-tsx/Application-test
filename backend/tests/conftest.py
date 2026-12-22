import pytest
from fastapi.testclient import TestClient

from app import store
from app.main import app


def _clean():
    store.reset()
    store.S.tokens.clear()  # reset() intentionally preserves valid tokens; isolate tests


@pytest.fixture(autouse=True)
def _reset():
    store.clock = __import__("time").time
    _clean()
    yield
    store.clock = __import__("time").time
    _clean()


@pytest.fixture
def c():
    return TestClient(app)


def login(c, username="admin", password=None, **extra):
    pw = password or {"admin": "Admin123!", "user": "User123!"}[username]
    r = c.post("/api/v1/auth/login", json={"username": username, "password": pw, **extra})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def hdr(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin(c):
    return hdr(login(c, "admin"))


@pytest.fixture
def user(c):
    return hdr(login(c, "user"))


def defects(c, admin, enabled=True, *names):
    r = c.post("/api/v1/admin/defects", json={"enabled": enabled, "defects": list(names)}, headers=admin)
    assert r.status_code == 200, r.text


PRODUCT = {"sku": "NEW-001", "name": "Widget", "price": 9.99, "category": "Home", "stock": 3}
SHIPPING = {"full_name": "A B", "email": "a@b.co", "address": "1 St", "city": "X", "postal_code": "12345",
            "country": "US"}
ORDER = {"items": [{"product_id": 1, "quantity": 1}], "shipping": SHIPPING, "payment_method": "card"}
