from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from .. import store
from ..deps import admin_user
from ..errors import ApiError

router = APIRouter(prefix="/users", tags=["users"], dependencies=[Depends(admin_user)])


class UserIn(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_.-]{3,32}$")
    password: str = Field(min_length=8, max_length=128)
    role: Literal["admin", "user"] = "user"


def _out(u: dict) -> dict:
    return {"id": u["id"], "username": u["username"], "role": u["role"], "disabled": u["disabled"]}


def _get(uid: int) -> dict:
    u = store.S.users.get(uid)
    if u is None:
        raise ApiError(404, "not_found", "User not found")
    return u


@router.get("", summary="List users (admin)")
def list_users():
    with store.LOCK:
        return {"items": [_out(u) for u in store.S.users.values()], "total": len(store.S.users)}


@router.post("", status_code=201, summary="Create user (admin)")
def create_user(body: UserIn):
    with store.LOCK:
        s = store.S
        if any(u["username"] == body.username for u in s.users.values()):
            raise ApiError(409, "duplicate_username", "Username already exists")
        u = {"id": s.next_user_id, "username": body.username, "password": body.password,
             "role": body.role, "disabled": False}
        s.users[u["id"]] = u
        s.next_user_id += 1
        return _out(u)


@router.get("/{user_id}", summary="Get user (admin)")
def get_user(user_id: int):
    with store.LOCK:
        return _out(_get(user_id))


@router.post("/{user_id}/disable", summary="Disable user (admin)")
def disable(user_id: int):
    with store.LOCK:
        u = _get(user_id)
        u["disabled"] = True
        return _out(u)


@router.post("/{user_id}/enable", summary="Enable user (admin)")
def enable(user_id: int):
    with store.LOCK:
        u = _get(user_id)
        u["disabled"] = False
        return _out(u)
