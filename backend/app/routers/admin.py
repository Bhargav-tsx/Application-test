"""Admin/test-isolation endpoints.

/admin/reset and /admin/seed-info are intentionally OPEN (no auth) so the automation
platform can isolate test runs without first logging in. All data is demo-only.
/admin/defects requires the admin role.
"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from .. import store
from ..deps import admin_user
from ..errors import bad

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/reset", summary="Reseed all data; clear lockouts, jobs, defects, rate limits (open)")
def reset():
    store.reset()
    return {"status": "reset"}


@router.get("/seed-info", summary="Demo users, counts and product SKUs (open, demo-only data)")
def seed_info():
    with store.LOCK:
        s = store.S
        return {
            "users": [{"username": u["username"], "password": u["password"], "role": u["role"],
                       "disabled": u["disabled"]} for u in s.users.values()],
            "counts": {"users": len(s.users), "products": len(s.products), "orders": len(s.orders),
                       "categories": len(store.CATEGORIES)},
            "categories": store.CATEGORIES,
            "product_skus": [p["sku"] for p in s.products.values()],
            "note": "Demo-only seeded credentials. No real data.",
        }


def _state() -> dict:
    return {"defects": [{"name": k, "enabled": store.S.defects[k], "description": d}
                        for k, d in store.DEFECTS.items()]}


class DefectsIn(BaseModel):
    enabled: bool
    defects: list[str] | None = None


@router.get("/defects", summary="List defect toggles and state (admin)")
def get_defects(_: dict = Depends(admin_user)):
    with store.LOCK:
        return _state()


@router.post("/defects", summary="Enable/disable named defects; omit `defects` for all (admin)")
def set_defects(body: DefectsIn, _: dict = Depends(admin_user)):
    names = body.defects if body.defects is not None else list(store.DEFECTS)
    unknown = [n for n in names if n not in store.DEFECTS]
    if unknown:
        raise bad("defects", f"unknown defects: {', '.join(unknown)}")
    with store.LOCK:
        for n in names:
            store.S.defects[n] = body.enabled
        return _state()
