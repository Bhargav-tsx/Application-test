from conftest import ORDER, SHIPPING, defects, hdr, login

O = "/api/v1/orders"
CART = "/api/v1/cart"


def test_cart_flow(c, user):
    assert c.get(CART).status_code == 401
    assert c.get(CART, headers=user).json() == {"items": [], "count": 0, "total": 0.0}
    r = c.post(CART + "/items", json={"product_id": 1, "quantity": 2}, headers=user)
    assert r.status_code == 201 and r.json()["count"] == 2
    r = c.post(CART + "/items", json={"product_id": 1, "quantity": 3}, headers=user)
    assert r.json()["items"][0]["quantity"] == 5
    assert c.patch(CART + "/items/1", json={"quantity": 1}, headers=user).json()["count"] == 1
    assert c.post(CART + "/items", json={"product_id": 1, "quantity": 0}, headers=user).status_code == 422
    assert c.post(CART + "/items", json={"product_id": 1, "quantity": 99}, headers=user).status_code == 422
    assert c.post(CART + "/items", json={"product_id": 999, "quantity": 1}, headers=user).status_code == 404
    assert c.patch(CART + "/items/7", json={"quantity": 1}, headers=user).status_code == 404
    assert c.delete(CART + "/items/1", headers=user).status_code == 204
    assert c.delete(CART + "/items/1", headers=user).status_code == 404
    c.post(CART + "/items", json={"product_id": 2, "quantity": 1}, headers=user)
    assert c.delete(CART, headers=user).status_code == 204
    assert c.get(CART, headers=user).json()["count"] == 0


def test_order_from_cart_and_stock(c, user):
    stock = c.get("/api/v1/products/3").json()["stock"]
    c.post(CART + "/items", json={"product_id": 3, "quantity": 2}, headers=user)
    r = c.post(O, json={"shipping": SHIPPING, "payment_method": "cod"}, headers=user)
    assert r.status_code == 201 and r.json()["status"] == "pending" and r.json()["items"][0]["quantity"] == 2
    assert c.get("/api/v1/products/3").json()["stock"] == stock - 2
    assert c.get(CART, headers=user).json()["count"] == 0
    oid = r.json()["id"]
    assert c.post(f"{O}/{oid}/cancel", headers=user).json()["status"] == "cancelled"
    assert c.get("/api/v1/products/3").json()["stock"] == stock


def test_order_errors(c, user):
    assert c.post(O, json=ORDER).status_code == 401
    assert c.post(O, json={**ORDER, "shipping": {**SHIPPING, "postal_code": "1"}}, headers=user).status_code == 422
    assert c.post(O, json={**ORDER, "payment_method": "bitcoin"}, headers=user).status_code == 422
    assert c.post(O, json={"shipping": SHIPPING, "payment_method": "card"}, headers=user).status_code == 422
    r = c.post(O, json={**ORDER, "items": [{"product_id": 999, "quantity": 1}]}, headers=user)
    assert r.status_code == 404
    r = c.post(O, json={**ORDER, "items": [{"product_id": 1, "quantity": 99}]}, headers=user)
    assert r.status_code == 409 and r.json()["error"]["code"] == "insufficient_stock"


def test_order_list_and_access(c, user, admin):
    mine = c.get(O, headers=user).json()
    assert mine["total"] == 4 and all(o["user_id"] == 2 for o in mine["items"])
    assert c.get(O, headers=admin).json()["total"] == 6
    assert c.get(O + "?status=paid", headers=user).json()["total"] == 1
    assert c.get(O + "?status=bogus", headers=user).status_code == 422
    assert c.get(O + "?page_size=2&page=2", headers=admin).json()["items"][0]["id"] == 3
    assert c.get(O + "/1", headers=user).status_code == 200
    assert c.get(O + "/4", headers=user).status_code == 403  # admin's order
    assert c.get(O + "/4", headers=admin).status_code == 200
    assert c.get(O + "/999", headers=user).status_code == 404


def test_transitions(c, user, admin):
    assert c.post(O + "/1/transition", json={"to": "paid"}, headers=user).json()["status"] == "paid"
    assert c.post(O + "/1/transition", json={"to": "shipped"}, headers=user).status_code == 403
    assert c.post(O + "/1/transition", json={"to": "shipped"}, headers=admin).json()["status"] == "shipped"
    r = c.post(O + "/1/transition", json={"to": "cancelled"}, headers=user)
    assert r.status_code == 409 and r.json()["error"]["code"] == "illegal_transition"
    assert r.json()["error"]["details"]["allowed"] == ["delivered"]
    assert c.post(O + "/1/transition", json={"to": "delivered"}, headers=admin).json()["status"] == "delivered"
    assert c.post(O + "/1/transition", json={"to": "paid"}, headers=admin).status_code == 409
    assert c.post(O + "/1/transition", json={"to": "pending"}, headers=admin).status_code == 422
    assert c.post(O + "/4/transition", json={"to": "paid"}, headers=user).status_code == 403
    assert c.post(O + "/5/cancel", headers=user).status_code == 409
    assert c.post(O + "/999/cancel", headers=user).status_code == 404


def test_country_xx_generic_500(c, user):
    r = c.post(O, json={**ORDER, "shipping": {**SHIPPING, "country": "XX"}}, headers=user)
    assert r.status_code == 500 and r.json()["error"]["code"] == "internal_error"
    assert r.json()["error"]["details"] is None and "Traceback" not in r.text
    assert "x-request-id" in r.headers


def test_defect_error_leak(c, admin, user):
    defects(c, admin, True, "error_leak")
    r = c.post(O, json={**ORDER, "shipping": {**SHIPPING, "country": "XX"}}, headers=user)
    assert r.status_code == 500 and "Traceback" in r.json()["error"]["details"]["traceback"]
    assert ".py" in r.text
    r = c.post(O, json={**ORDER, "payment_method": "x"}, headers=user)
    assert r.status_code == 422 and "debug" in r.json()["error"]["details"]


def test_defect_idor(c, admin, user):
    defects(c, admin, True, "idor_orders")
    assert c.get(O + "/4", headers=user).status_code == 200
    assert c.get(O + "/4").status_code == 401
