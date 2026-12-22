"""In-memory state store (module-level, lock-protected, reseeded by reset())."""
import threading
import time
from datetime import datetime, timedelta, timezone

LOCK = threading.RLock()
VERSION = "1.0.0"
STARTED = time.time()
clock = time.time  # tests may monkeypatch this to control time deterministically

DEFECTS = {
    "wrong_status_create": "POST /products returns 200 instead of 201",
    "slow_products": "GET /products is delayed by 2 seconds",
    "missing_validation": "POST /products accepts negative price and empty name",
    "error_leak": "500s and 422s on /orders include stack trace / internal paths in details",
    "sort_broken": "GET /products?sort=price sorts lexicographically (as strings)",
    "pagination_off_by_one": "page>=2 repeats last item of previous page; total_pages is one too high",
    "idor_orders": "GET /orders/{id} skips the ownership check",
    "security_headers_missing": "X-Content-Type-Options / X-Frame-Options / Cache-Control: no-store are removed",
    "login_no_lockout": "Account lockout after 5 bad logins is disabled",
    "xss_reflect": "GET /echo-html reflects ?name= unescaped into text/html",
}

SEED_USERS = [
    (1, "admin", "Admin123!", "admin", False),
    (2, "user", "User123!", "user", False),
    (3, "disabled", "Disabled123!", "user", True),
]
CATEGORIES = ["Electronics", "Books", "Clothing", "Home", "Sports"]
_NOUNS = {
    "Electronics": ["Headphones", "Keyboard", "Webcam", "Charger", "Speaker", "Monitor"],
    "Books": ["Novel", "Cookbook", "Atlas", "Biography", "Textbook", "Comic"],
    "Clothing": ["T-Shirt", "Jacket", "Socks", "Hat", "Jeans", "Scarf"],
    "Home": ["Lamp", "Mug", "Pillow", "Vase", "Clock", "Rug"],
    "Sports": ["Football", "Yoga Mat", "Dumbbell", "Racket", "Helmet", "Bottle"],
}
BASE_TIME = datetime(2024, 1, 1, tzinfo=timezone.utc)


def iso(ts: float | None = None) -> str:
    dt = datetime.fromtimestamp(clock() if ts is None else ts, tz=timezone.utc)
    return dt.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _seed_products() -> dict:
    out, i = {}, 0
    for cat in CATEGORIES:
        for noun in _NOUNS[cat]:
            i += 1
            out[i] = {
                "id": i, "sku": f"SKU-{i:04d}", "name": f"{noun} {i}",
                "description": f"Demo {cat.lower()} item: {noun}",
                "price": round(5 + (i * 7.37) % 200, 2), "category": cat,
                "stock": (i * 13) % 50 + 5,
                "image_url": None if i % 2 == 0 else f"placeholder:product-{i}",
                "created_at": (BASE_TIME + timedelta(days=i)).isoformat().replace("+00:00", "Z"),
                "version": 1,
            }
    return out


class State:
    def __init__(self):
        self.users = {u[0]: {"id": u[0], "username": u[1], "password": u[2], "role": u[3], "disabled": u[4]}
                      for u in SEED_USERS}
        self.next_user_id = 4
        self.tokens: dict[str, dict] = {}
        self.failed_logins: dict[str, int] = {}
        self.products = _seed_products()
        self.next_product_id = len(self.products) + 1
        self.carts: dict[int, dict[int, int]] = {}
        self.orders: dict[int, dict] = {}
        self.jobs: dict[str, dict] = {}
        self.next_job = 1
        self.uploads: dict[str, dict] = {}
        self.next_upload = 1
        self.defects = {k: False for k in DEFECTS}
        self.rate: dict[str, list] = {}
        self.flaky: dict[int, int] = {}
        self._seed_orders()

    def _seed_orders(self):
        spec = [(2, "pending"), (2, "paid"), (2, "shipped"), (1, "delivered"), (2, "cancelled"), (1, "pending")]
        for n, (uid, status) in enumerate(spec, start=1):
            p = self.products[n]
            ts = (BASE_TIME + timedelta(days=100 + n)).isoformat().replace("+00:00", "Z")
            self.orders[n] = {
                "id": n, "user_id": uid, "status": status,
                "items": [{"product_id": p["id"], "sku": p["sku"], "name": p["name"],
                           "unit_price": p["price"], "quantity": 1, "line_total": p["price"]}],
                "total": p["price"],
                "shipping": {"full_name": "Demo Person", "email": "demo@example.test", "address": "1 Test St",
                             "city": "Testville", "postal_code": "12345", "country": "US"},
                "payment_method": "card", "created_at": ts, "updated_at": ts,
            }
        self.next_order_id = len(spec) + 1


S = State()


def reset() -> None:
    """Reseed everything. Tokens survive only if their user id exists after reseed and is enabled."""
    global S
    with LOCK:
        new = State()
        new.tokens = {t: dict(v) for t, v in S.tokens.items()
                      if (u := new.users.get(v["user_id"])) is not None and not u["disabled"]}
        S = new


def defect(name: str) -> bool:
    return S.defects.get(name, False)
