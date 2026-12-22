"""Error envelope + exception handlers."""
import logging
import traceback

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import store

log = logging.getLogger("sut")

_CODES = {400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found",
          405: "method_not_allowed", 409: "conflict", 412: "precondition_failed",
          413: "payload_too_large", 415: "unsupported_media_type", 422: "validation_error",
          423: "account_locked", 429: "rate_limited"}


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, details=None, headers: dict | None = None):
        self.status, self.code, self.message, self.details, self.headers = status, code, message, details, headers


def envelope(code: str, message: str, details=None) -> dict:
    return {"error": {"code": code, "message": message, "details": details}}


def error_response(status, code, message, details=None, headers=None) -> JSONResponse:
    return JSONResponse(envelope(code, message, jsonable_encoder(details)), status_code=status, headers=headers)


def validation_error(errors: list[dict]) -> RequestValidationError:
    return RequestValidationError(errors)


def bad(field: str, msg: str, where: str = "body") -> RequestValidationError:
    return RequestValidationError([{"type": "value_error", "loc": (where, field), "msg": msg}])


def server_error_response(request: Request, exc: Exception) -> JSONResponse:
    log.error("unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    details = None
    if store.defect("error_leak"):  # DEFECT error_leak
        details = {"exception": type(exc).__name__, "message": str(exc),
                   "traceback": "".join(traceback.format_exception(exc))}
    return error_response(500, "internal_error", "Internal server error", details)


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api(request: Request, exc: ApiError):
        return error_response(exc.status, exc.code, exc.message, exc.details, exc.headers)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        code = _CODES.get(exc.status_code, "http_error")
        return error_response(exc.status_code, code, str(exc.detail), None, getattr(exc, "headers", None))

    @app.exception_handler(RequestValidationError)
    async def _val(request: Request, exc: RequestValidationError):
        errs = [{"loc": [x for x in e.get("loc", ())], "msg": str(e.get("msg")), "type": e.get("type")}
                for e in exc.errors()]
        details: dict = {"errors": errs}
        if store.defect("error_leak") and request.url.path.startswith("/api/v1/orders"):  # DEFECT error_leak
            details["debug"] = {"file": __file__, "trace": "".join(traceback.format_stack())}
        return error_response(422, "validation_error", "Request validation failed", details)
