from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel, Field

from .. import store
from ..deps import current_user, paginate
from ..errors import ApiError, bad

cart_router = APIRouter(prefix="/cart", tags=["cart"])
router = APIRouter(prefix="/orders", tags=["orders"])

NEXT = {"pending": ["paid", "cancelled"], "paid": ["shipped", "cancelled"],
        "shipped": ["delivered"], "delivered": [], "cancelled": []}
Status = Literal["pending", "paid", "shipped", "delivered", "cancelled"]


# ---------------------------------------------------------------- cart
class CartItemIn(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=99)


class QtyIn(BaseModel):
    quantity: int = Field(ge=1, le=99)


def _cart_view(uid: int) -> dict:
    items, total = [], 0.0
    for pid, qty in store.S.carts.get(uid, {}).items():
        p = store.S.products.get(pid)
        if p is None:
            continue
        line = round(p["price"] * qty, 2)
        total += line
        items.append({"product_id": pid, "sku": p["sku"], "name": p["name"], "price": p["price"],
                      "quantity": qty, "line_total": line})
    return {"items": items, "count": sum(i["quantity"] for i in items), "total": round(total, 2)}


def _product(pid: int) -> dict:
    p = store.S.products.get(pid)
    if p is None:
        raise ApiError(404, "product_not_found", "Product not found", {"product_id": pid})
    return p


@cart_router.get("", summary="Get my cart")
def get_cart(user: dict = Depends(current_user)):
    with store.LOCK:
        return _cart_view(user["id"])


@cart_router.post("/items", status_code=201, summary="Add item (quantities merge, max 99)")
def add_item(body: CartItemIn, user: dict = Depends(current_user)):
    with store.LOCK:
        _product(body.product_id)
        cart = store.S.carts.setdefault(user["id"], {})
        new_qty = cart.get(body.product_id, 0) + body.quantity
        if new_qty > 99:
            raise bad("quantity", "total quantity for a product may not exceed 99")
        cart[body.product_id] = new_qty
        return _cart_view(user["id"])


@cart_router.patch("/items/{product_id}", summary="Set item quantity")
def set_item(product_id: int, body: QtyIn, user: dict = Depends(current_user)):
    with store.LOCK:
        cart = store.S.carts.get(user["id"], {})
        if product_id not in cart:
            raise ApiError(404, "not_found", "Item not in cart")
        cart[product_id] = body.quantity
        return _cart_view(user["id"])


@cart_router.delete("/items/{product_id}", status_code=204, summary="Remove item")
def del_item(product_id: int, user: dict = Depends(current_user)):
    with store.LOCK:
        cart = store.S.carts.get(user["id"], {})
        if cart.pop(product_id, None) is None:
            raise ApiError(404, "not_found", "Item not in cart")
    return Response(status_code=204)


@cart_router.delete("", status_code=204, summary="Clear cart")
def clear_cart(user: dict = Depends(current_user)):
    with store.LOCK:
        store.S.carts.pop(user["id"], None)
    return Response(status_code=204)


# ---------------------------------------------------------------- orders
class OrderItemIn(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=99)


class Shipping(BaseModel):
    full_name: str = Field(min_length=1, max_length=100)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=200)
    address: str = Field(min_length=1, max_length=200)
    city: str = Field(min_length=1, max_length=100)
    postal_code: str = Field(pattern=r"^\d{5}$")
    country: str = Field(pattern=r"^[A-Za-z]{2}$")


class OrderIn(BaseModel):
    items: list[OrderItemIn] | None = None
    shipping: Shipping
    payment_method: Literal["card", "cod", "invoice"]


class TransitionIn(BaseModel):
    to: Literal["paid", "shipped", "delivered", "cancelled"]


def _can_see(user: dict, o: dict) -> bool:
    return user["role"] == "admin" or o["user_id"] == user["id"]


def _order(oid: int) -> dict:
    o = store.S.orders.get(oid)
    if o is None:
        raise ApiError(404, "not_found", "Order not found")
    return o


@router.post("", status_code=201, summary="Create order from items or cart",
             responses={404: {"description": "Unknown product"}, 409: {"description": "Insufficient stock"},
                        422: {"description": "Validation error"}})
def create_order(body: OrderIn, user: dict = Depends(current_user)):
    if body.shipping.country.upper() == "XX":
        raise RuntimeError("Simulated unhandled failure for country XX")  # always 500 (leaks only w/ error_leak)
    with store.LOCK:
        s = store.S
        wanted: dict[int, int] = {}
        if body.items:
            for it in body.items:
                wanted[it.product_id] = wanted.get(it.product_id, 0) + it.quantity
        else:
            wanted = dict(s.carts.get(user["id"], {}))
        if not wanted:
            raise bad("items", "no items provided and cart is empty")
        for pid in wanted:
            _product(pid)
        for pid, qty in wanted.items():
            if s.products[pid]["stock"] < qty:
                raise ApiError(409, "insufficient_stock", "Insufficient stock",
                               {"product_id": pid, "requested": qty, "available": s.products[pid]["stock"]})
        items = []
        for pid, qty in wanted.items():
            p = s.products[pid]
            p["stock"] -= qty
            items.append({"product_id": pid, "sku": p["sku"], "name": p["name"], "unit_price": p["price"],
                          "quantity": qty, "line_total": round(p["price"] * qty, 2)})
        now = store.iso()
        o = {"id": s.next_order_id, "user_id": user["id"], "status": "pending", "items": items,
             "total": round(sum(i["line_total"] for i in items), 2), "shipping": body.shipping.model_dump(),
             "payment_method": body.payment_method, "created_at": now, "updated_at": now}
        s.orders[o["id"]] = o
        s.next_order_id += 1
        s.carts.pop(user["id"], None)
        return o


@router.get("", summary="List my orders (admin: all)")
def list_orders(status: Status | None = None, page: int = Query(1, ge=1),
                page_size: int = Query(10, ge=1, le=100), user: dict = Depends(current_user)):
    with store.LOCK:
        items = [o for o in sorted(store.S.orders.values(), key=lambda o: o["id"])
                 if _can_see(user, o) and (status is None or o["status"] == status)]
        return paginate(items, page, page_size)


@router.get("/{order_id}", summary="Get order", responses={403: {"description": "Not your order"}})
def get_order(order_id: int, user: dict = Depends(current_user)):
    with store.LOCK:
        o = _order(order_id)
        if not _can_see(user, o) and not store.defect("idor_orders"):  # DEFECT idor_orders
            raise ApiError(403, "forbidden", "You do not own this order")
        return o


def _transition(order_id: int, to: str, user: dict) -> dict:
    with store.LOCK:
        o = _order(order_id)
        if not _can_see(user, o):
            raise ApiError(403, "forbidden", "You do not own this order")
        if to in ("shipped", "delivered") and user["role"] != "admin":
            raise ApiError(403, "forbidden", f"Admin role required to mark order {to}")
        allowed = NEXT[o["status"]]
        if to not in allowed:
            raise ApiError(409, "illegal_transition", f"Cannot go from {o['status']} to {to}",
                           {"current": o["status"], "requested": to, "allowed": allowed})
        if to == "cancelled":
            for it in o["items"]:
                p = store.S.products.get(it["product_id"])
                if p:
                    p["stock"] += it["quantity"]
        o["status"] = to
        o["updated_at"] = store.iso()
        return o


@router.post("/{order_id}/cancel", summary="Cancel order (pending/paid only)")
def cancel(order_id: int, user: dict = Depends(current_user)):
    return _transition(order_id, "cancelled", user)


@router.post("/{order_id}/transition", summary="State machine: pending->paid->shipped->delivered",
             responses={409: {"description": "illegal_transition; details.allowed lists valid targets"}})
def transition(order_id: int, body: TransitionIn, user: dict = Depends(current_user)):
    return _transition(order_id, body.to, user)
