import time

from conftest import PRODUCT, defects

P = "/api/v1/products"


def test_list_defaults_and_paging(c):
    r = c.get(P).json()
    assert r["total"] == 30 and len(r["items"]) == 10 and r["total_pages"] == 3 and r["page"] == 1
    assert c.get(P + "?page=3&page_size=10").json()["items"][0]["id"] == 21
    assert c.get(P + "?page_size=101").status_code == 422
    assert c.get(P + "?page=0").status_code == 422
    item = r["items"][0]
    assert {"id", "sku", "name", "description", "price", "category", "stock", "image_url", "created_at",
            "version"} <= set(item)


def test_filters_sort(c):
    assert c.get(P + "/categories").json()["items"] == ["Books", "Clothing", "Electronics", "Home", "Sports"]
    r = c.get(P + "?category=books&page_size=100").json()
    assert r["total"] == 6
    assert c.get(P + "?q=sku-0007").json()["total"] == 1
    r = c.get(P + "?min_price=50&max_price=100&page_size=100").json()["items"]
    assert r and all(50 <= p["price"] <= 100 for p in r)
    prices = [p["price"] for p in c.get(P + "?sort=price&page_size=100").json()["items"]]
    assert prices == sorted(prices)
    prices = [p["price"] for p in c.get(P + "?sort=-price&page_size=100").json()["items"]]
    assert prices == sorted(prices, reverse=True)
    assert c.get(P + "?sort=bogus").status_code == 422


def test_get_product_and_etag(c):
    r = c.get(P + "/1")
    assert r.status_code == 200 and r.headers["etag"] == '"1-1"'
    assert c.get(P + "/999").status_code == 404
    assert c.get(P + "/abc").status_code == 422


def test_create_product(c, user):
    assert c.post(P, json=PRODUCT).status_code == 401
    r = c.post(P, json=PRODUCT, headers=user)
    assert r.status_code == 201 and r.headers["location"] == f"{P}/{r.json()['id']}"
    assert r.headers["etag"] == f'"{r.json()["id"]}-1"'
    assert c.post(P, json=PRODUCT, headers=user).status_code == 409
    for bad in ({**PRODUCT, "sku": "OK-2", "price": -1}, {**PRODUCT, "sku": "OK-3", "name": ""},
                {"sku": "x"}):
        assert c.post(P, json=bad, headers=user).status_code == 422
    assert c.post(P, content="{bad", headers={**user, "Content-Type": "application/json"}).status_code == 422


def test_put_patch_delete_etag(c, user, admin):
    full = {**PRODUCT, "sku": "SKU-0001"}
    r = c.put(P + "/1", json=full, headers=user)
    assert r.status_code == 200 and r.json()["version"] == 2 and r.headers["etag"] == '"1-2"'
    assert c.put(P + "/1", json=full, headers={**user, "If-Match": '"1-1"'}).status_code == 412
    assert c.put(P + "/1", json=full, headers={**user, "If-Match": '"1-2"'}).status_code == 200
    r = c.patch(P + "/1", json={"price": 1.5}, headers={**user, "If-Match": '"1-3"'})
    assert r.json()["price"] == 1.5 and r.json()["version"] == 4
    assert c.patch(P + "/1", json={"price": 1.5}, headers={**user, "If-Match": '"1-1"'}).status_code == 412
    assert c.patch(P + "/1", json={"name": None}, headers=user).status_code == 422
    assert c.patch(P + "/1", json={"sku": "SKU-0002"}, headers=user).status_code == 409
    assert c.patch(P + "/999", json={"price": 1}, headers=user).status_code == 404
    assert c.put(P + "/1", json=full).status_code == 401
    assert c.delete(P + "/2", headers=user).status_code == 403
    assert c.delete(P + "/2", headers={**admin, "If-Match": '"2-9"'}).status_code == 412
    assert c.delete(P + "/2", headers=admin).status_code == 204
    assert c.get(P + "/2").status_code == 404
    assert c.delete(P + "/2", headers=admin).status_code == 404


def test_defect_wrong_status_create(c, admin):
    defects(c, admin, True, "wrong_status_create")
    assert c.post(P, json=PRODUCT, headers=admin).status_code == 200


def test_defect_slow_products(c, admin):
    t = time.time()
    c.get(P)
    assert time.time() - t < 1.5
    defects(c, admin, True, "slow_products")
    t = time.time()
    c.get(P)
    assert time.time() - t >= 2


def test_defect_missing_validation(c, admin):
    defects(c, admin, True, "missing_validation")
    r = c.post(P, json={**PRODUCT, "price": -5, "name": ""}, headers=admin)
    assert r.status_code == 201 and r.json()["price"] == -5
    assert c.post(P, json={"sku": "x"}, headers=admin).status_code == 422  # sku still validated


def test_defect_sort_broken(c, admin):
    defects(c, admin, True, "sort_broken")
    prices = [p["price"] for p in c.get(P + "?sort=price&page_size=100").json()["items"]]
    assert prices != sorted(prices) and [str(p) for p in prices] == sorted(str(p) for p in prices)


def test_defect_pagination(c, admin):
    p1 = c.get(P + "?page_size=10").json()
    defects(c, admin, True, "pagination_off_by_one")
    p2 = c.get(P + "?page=2&page_size=10").json()
    assert p2["items"][0]["id"] == p1["items"][-1]["id"]
    assert p2["total_pages"] == 4
