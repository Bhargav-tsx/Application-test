"""Auth dependencies and small shared helpers."""
import math

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import store
from .errors import ApiError

_bearer = HTTPBearer(auto_error=False)
_WWW = {"WWW-Authenticate": "Bearer"}


def public_user(u: dict) -> dict:
    return {"id": u["id"], "username": u["username"], "role": u["role"]}


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    if creds is None:
        raise ApiError(401, "unauthorized", "Missing or malformed Authorization header", headers=_WWW)
    with store.LOCK:
        tok = store.S.tokens.get(creds.credentials)
        if tok is None:
            raise ApiError(401, "invalid_token", "Invalid or revoked token", headers=_WWW)
        if store.clock() >= tok["expires_at"]:
            raise ApiError(401, "token_expired", "Token has expired", headers=_WWW)
        user = store.S.users.get(tok["user_id"])
        if user is None or user["disabled"]:
            raise ApiError(403, "account_disabled", "Account is disabled")
        return {**user, "token": creds.credentials}


def admin_user(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "admin":
        raise ApiError(403, "forbidden", "Admin role required")
    return user


def paginate(items: list, page: int, page_size: int, defect: bool = False) -> dict:
    total = len(items)
    start = (page - 1) * page_size
    if defect and page >= 2:  # DEFECT pagination_off_by_one
        start -= 1
    pages = math.ceil(total / page_size)
    if defect:
        pages += 1
    return {"items": items[start:start + page_size], "total": total, "page": page,
            "page_size": page_size, "total_pages": pages}
