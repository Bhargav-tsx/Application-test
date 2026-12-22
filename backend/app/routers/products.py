import time
from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, ValidationError

from .. import store
from ..deps import admin_user, current_user, paginate
from ..errors import ApiError, bad

router = APIRouter(prefix="/products", tags=["products"])
SORT_FIELDS = {"name", "price", "created_at", "stock", "sku"}


class ProductIn(BaseModel):
    sku: str = Field(pattern=r"^[A-Za-z0-9-]{3,32}$")
    name: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=2000)
    price: float = Field(ge=0, le=1_000_000, allow_inf_nan=False)
    category: str = Field(min_length=1, max_length=50)
    stock: int = Field(0, ge=0, le=1_000_000)
    image_url: str | None = Field(None, max_length=500)


class ProductInLoose(ProductIn):
    """Used only when defect `missing_validation` is on."""
    name: str
    price: float


class ProductPatch(BaseModel):
    sku: str | None = Field(None, pattern=r"^[A-Za-z0-9-]{3,32}$")
    name: str | None = Field(None, min_length=1, max_length=120)
    description: str | None = Field(None, max_length=2000)
    price: float | None = Field(None, ge=0, le=1_000_000, allow_inf_nan=False)
    category: str | None = Field(None, min_length=1, max_length=50)
    stock: int | None = Field(None, ge=0, le=1_000_000)
    image_url: str | None = Field(None, max_length=500)


def etag(p: dict) -> str:
    return f'"{p["id"]}-{p["version"]}"'


def _get(pid: int) -> dict:
    p = store.S.products.get(pid)
    if p is None:
        raise ApiError(404, "not_found", "Product not found")
    return p


def _check_if_match(request: Request, p: dict) -> None:
    header = request.headers.get("if-match")
    if header is None:
        return
    tags = [t.strip().removeprefix("W/") for t in header.split(",")]
    if "*" not in tags and etag(p) not in tags:
        raise ApiError(412, "precondition_failed", "If-Match does not match current ETag",
                       {"current_etag": etag(p)})


def _dup_sku(sku: str, exclude: int | None = None) -> None:
    if any(p["sku"] == sku and p["id"] != exclude for p in store.S.products.values()):
        raise ApiError(409, "duplicate_sku", "SKU already exists", {"sku": sku})


@router.get("/categories", summary="List product categories")
def categories():
    with store.LOCK:
        return {"items": sorted({p["category"] for p in store.S.products.values()})}


@router.get("", summary="List products (paged, sortable, filterable)")
def list_products(
    page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100),
    sort: str | None = Query(None, description="name|price|created_at|stock|sku; prefix '-' for desc"),
    q: str | None = None, category: str | None = None,
    min_price: float | None = None, max_price: float | None = None,
):
    if store.defect("slow_products"):  # DEFECT slow_products
        time.sleep(2)
    field = (sort or "").removeprefix("-")
    if sort is not None and field not in SORT_FIELDS:
        raise bad("sort", f"must be one of {sorted(SORT_FIELDS)} optionally prefixed with '-'", "query")
    with store.LOCK:
        items = sorted(store.S.products.values(), key=lambda p: p["id"])
    if q:
        ql = q.lower()
        items = [p for p in items if ql in p["name"].lower() or ql in p["description"].lower()
                 or ql in p["sku"].lower()]
    if category:
        items = [p for p in items if p["category"].lower() == category.lower()]
    if min_price is not None:
        items = [p for p in items if p["price"] >= min_price]
    if max_price is not None:
        items = [p for p in items if p["price"] <= max_price]
    if sort:
        if field == "price" and store.defect("sort_broken"):  # DEFECT sort_broken
            key = lambda p: str(p["price"])
        elif field == "name":
            key = lambda p: p["name"].lower()
        else:
            key = lambda p: p[field]
        items = sorted(items, key=key, reverse=sort.startswith("-"))
    return paginate(items, page, page_size, store.defect("pagination_off_by_one"))


@router.get("/{product_id}", summary="Get product", responses={404: {"description": "Not found"}})
def get_product(product_id: int, response: Response):
    with store.LOCK:
        p = _get(product_id)
        response.headers["ETag"] = etag(p)
        return p


@router.post("", status_code=201, summary="Create product",
             responses={409: {"description": "Duplicate SKU"}, 422: {"description": "Validation error"}},
             openapi_extra={"requestBody": {"required": True, "content": {
                 "application/json": {"schema": ProductIn.model_json_schema()}}}})
async def create_product(request: Request, response: Response, _: dict = Depends(current_user)):
    try:
        data = await request.json()
    except ValueError:
        raise RequestValidationError([{"type": "json_invalid", "loc": ("body",), "msg": "Invalid JSON"}])
    model = ProductInLoose if store.defect("missing_validation") else ProductIn  # DEFECT missing_validation
    try:
        body = model.model_validate(data)
    except ValidationError as e:
        raise RequestValidationError([{**x, "loc": ("body", *x["loc"])} for x in e.errors()])
    with store.LOCK:
        s = store.S
        _dup_sku(body.sku)
        p = {"id": s.next_product_id, **body.model_dump(), "created_at": store.iso(), "version": 1}
        s.products[p["id"]] = p
        s.next_product_id += 1
    response.headers["Location"] = f"/api/v1/products/{p['id']}"
    response.headers["ETag"] = etag(p)
    if store.defect("wrong_status_create"):  # DEFECT wrong_status_create
        response.status_code = 200
    return p


@router.put("/{product_id}", summary="Replace product (honours If-Match)",
            responses={412: {"description": "If-Match mismatch"}, 409: {"description": "Duplicate SKU"}})
def put_product(product_id: int, body: ProductIn, request: Request, response: Response,
                _: dict = Depends(current_user)):
    with store.LOCK:
        p = _get(product_id)
        _check_if_match(request, p)
        _dup_sku(body.sku, product_id)
        p.update(body.model_dump())
        p["version"] += 1
        response.headers["ETag"] = etag(p)
        return p


@router.patch("/{product_id}", summary="Partially update product (honours If-Match)",
              responses={412: {"description": "If-Match mismatch"}})
def patch_product(product_id: int, body: ProductPatch, request: Request, response: Response,
                  _: dict = Depends(current_user)):
    updates = body.model_dump(exclude_unset=True)
    for k, v in updates.items():
        if v is None and k != "image_url":
            raise bad(k, "must not be null")
    with store.LOCK:
        p = _get(product_id)
        _check_if_match(request, p)
        if "sku" in updates:
            _dup_sku(updates["sku"], product_id)
        p.update(updates)
        p["version"] += 1
        response.headers["ETag"] = etag(p)
        return p


@router.delete("/{product_id}", status_code=204, summary="Delete product (admin only; honours If-Match)")
def delete_product(product_id: int, request: Request, _: dict = Depends(admin_user)):
    with store.LOCK:
        p = _get(product_id)
        _check_if_match(request, p)
        del store.S.products[product_id]
    return Response(status_code=204)
