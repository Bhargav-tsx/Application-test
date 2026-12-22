from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field
import secrets

from .. import store
from ..deps import current_user, public_user
from ..errors import ApiError

router = APIRouter(prefix="/auth", tags=["auth"])
MAX_FAILS = 5


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)
    expires_in: int = Field(3600, ge=1, le=3600, description="Token lifetime in seconds")


@router.post("/login", summary="Obtain an opaque bearer token",
             responses={401: {"description": "Bad credentials"}, 403: {"description": "account_disabled"},
                        423: {"description": "Locked after 5 consecutive failures"}})
def login(body: LoginIn):
    with store.LOCK:
        s = store.S
        lockout = not store.defect("login_no_lockout")  # DEFECT login_no_lockout
        if lockout and s.failed_logins.get(body.username, 0) >= MAX_FAILS:
            raise ApiError(423, "account_locked", "Too many failed attempts; account locked")
        user = next((u for u in s.users.values() if u["username"] == body.username), None)
        if user is None or not secrets.compare_digest(user["password"], body.password):
            s.failed_logins[body.username] = s.failed_logins.get(body.username, 0) + 1
            raise ApiError(401, "invalid_credentials", "Invalid username or password",
                           headers={"WWW-Authenticate": "Bearer"})
        if user["disabled"]:
            raise ApiError(403, "account_disabled", "Account is disabled")
        s.failed_logins.pop(body.username, None)
        token = secrets.token_urlsafe(32)
        s.tokens[token] = {"user_id": user["id"], "expires_at": store.clock() + body.expires_in}
        return {"access_token": token, "token_type": "bearer", "expires_in": body.expires_in,
                "user": public_user(user)}


@router.post("/logout", status_code=204, summary="Revoke the current token")
def logout(user: dict = Depends(current_user)):
    with store.LOCK:
        store.S.tokens.pop(user["token"], None)
    return Response(status_code=204)


@router.get("/me", summary="Current user")
def me(user: dict = Depends(current_user)):
    return public_user(user)
