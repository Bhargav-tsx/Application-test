"""Test helper endpoints (no auth): status, delay, echo, flaky, large, random-json, limited,
upload/download, redirect, cookies, content types, echo-html."""
import asyncio
import hashlib
import html
import json
import math
import random
import re
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, File, Query, Request, Response, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse

from .. import store
from ..errors import ApiError, bad

router = APIRouter(tags=["helpers"])
REDACT = {"authorization", "cookie", "proxy-authorization", "set-cookie", "x-api-key"}
MAX_UPLOAD = 1024 * 1024
ALLOWED_UPLOADS = {  # content-type -> allowed extensions
    "image/png": {".png"}, "image/jpeg": {".jpg", ".jpeg"}, "application/pdf": {".pdf"},
    "text/plain": {".txt"}, "text/csv": {".csv"},
}
SAMPLE_PDF = (b"%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
              b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n"
              b"trailer<</Root 1 0 R/Size 4>>\n%%EOF\n")
SAMPLES = {
    "sample.txt": ("text/plain", b"Hello from the demo backend.\n"),
    "sample.csv": ("text/csv", b"id,name,qty\n1,widget,3\n2,gadget,5\n"),
    "report.pdf": ("application/pdf", SAMPLE_PDF),
}


# ------------------------------------------------------------ status / delay / echo
@router.get("/status/{code}", summary="Respond with the given HTTP status (100..599)")
def status_code(code: int):
    if not 100 <= code <= 599:
        raise bad("code", "must be between 100 and 599", "path")
    if code in (204, 304):
        return Response(status_code=code)
    if code < 200:  # 1xx cannot be a final response over HTTP/1.1 (h11/curl hang): simulate
        return JSONResponse({"status": code, "simulated": True}, headers={"X-Simulated-Status": str(code)})
    return JSONResponse({"status": code}, status_code=code)


@router.get("/delay/{ms}", summary="Sleep ms milliseconds (capped at 10000)")
async def delay(ms: int):
    if ms < 0:
        raise bad("ms", "must be >= 0", "path")
    used = min(ms, 10000)
    await asyncio.sleep(used / 1000)
    return {"requested_ms": ms, "delayed_ms": used, "capped": ms > used}


@router.api_route("/echo", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                  summary="Echo the request (authorization/cookie redacted)")
async def echo(request: Request):
    raw = (await request.body())[:100_000]
    text = raw.decode("utf-8", errors="replace")
    ctype = request.headers.get("content-type")
    parsed = None
    if ctype and "json" in ctype:
        try:
            parsed = json.loads(text)
        except ValueError:
            parsed = None
    query: dict = {}
    for k, v in request.query_params.multi_items():
        query[k] = [query[k], v] if k in query and not isinstance(query[k], list) else (
            query[k] + [v] if k in query else v)
    return {"method": request.method, "path": request.url.path, "query": query,
            "headers": {k: ("[redacted]" if k in REDACT else v) for k, v in request.headers.items()},
            "content_type": ctype, "body": text, "json": parsed}


@router.get("/echo-html", response_class=HTMLResponse, summary="Reflect ?name= into HTML (xss_reflect defect)")
def echo_html(name: str = Query("world", max_length=200)):
    shown = name if store.defect("xss_reflect") else html.escape(name)  # DEFECT xss_reflect
    return HTMLResponse(f"<!doctype html><html><body><h1>Hello, {shown}</h1></body></html>")


# ------------------------------------------------------------ flaky / large / random
@router.get("/flaky", summary="Deterministic failures: call n fails iff Random(f'{seed}:{n}') < fail_rate")
def flaky(fail_rate: float = Query(0.5, ge=0, le=1), seed: int = 0):
    with store.LOCK:
        n = store.S.flaky.get(seed, 0)
        store.S.flaky[seed] = n + 1
    if random.Random(f"{seed}:{n}").random() < fail_rate:
        raise ApiError(500, "flaky_failure", "Simulated flaky failure", {"seed": seed, "call": n})
    return {"status": "ok", "seed": seed, "call": n}


@router.get("/large", summary="Response body of kb kilobytes (1..10240)")
def large(kb: int = Query(1, ge=1, le=10240)):
    return Response(content=b"x" * (kb * 1024), media_type="text/plain")


@router.get("/random-json", summary="Deterministic JSON for a given seed")
def random_json(seed: int | None = None):
    used = seed if seed is not None else random.randrange(1_000_000)
    r = random.Random(used)
    return {"seed": used, "id": f"{r.getrandbits(64):016x}", "name": f"item-{r.randint(1, 9999)}",
            "value": round(r.uniform(0, 1000), 3), "active": r.random() < 0.5,
            "tags": [r.choice(["red", "green", "blue", "alpha", "beta"]) for _ in range(3)],
            "created_at": (store.BASE_TIME + timedelta(seconds=r.randint(0, 10**7))).isoformat()}


@router.get("/limited", summary="Rate limited: 5 requests / 10 s per client (X-Client-Id or IP)")
def limited(request: Request, response: Response):
    key = request.headers.get("x-client-id") or (request.client.host if request.client else "anon")
    with store.LOCK:
        now = store.clock()
        win = store.S.rate.get(key)
        if win is None or now - win[0] >= 10:
            win = store.S.rate[key] = [now, 0]
        reset_in = max(1, math.ceil(10 - (now - win[0])))
        if win[1] >= 5:
            raise ApiError(429, "rate_limited", "Rate limit exceeded", {"retry_after": reset_in},
                           {"Retry-After": str(reset_in), "X-RateLimit-Limit": "5",
                            "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": str(reset_in)})
        win[1] += 1
        remaining = 5 - win[1]
    response.headers.update({"X-RateLimit-Limit": "5", "X-RateLimit-Remaining": str(remaining),
                             "X-RateLimit-Reset": str(reset_in)})
    return {"status": "ok", "remaining": remaining}


# ------------------------------------------------------------ upload / download
def _safe_name(name: str) -> str:
    base = re.split(r"[\\/]", name)[-1]
    return re.sub(r"[^A-Za-z0-9._-]", "_", base)[:100] or "file"


@router.post("/upload", status_code=201, summary="Upload a file (multipart field 'file', max 1 MB)",
             responses={413: {"description": "Too large"}, 415: {"description": "Type not allowed"}})
def upload(file: UploadFile = File(...)):
    name = _safe_name(file.filename or "")
    ext = "." + name.rsplit(".", 1)[-1].lower() if "." in name else ""
    ctype = (file.content_type or "").split(";")[0].strip().lower()
    if ext not in ALLOWED_UPLOADS.get(ctype, set()):
        raise ApiError(415, "unsupported_media_type", "Only png/jpeg/pdf/txt/csv allowed",
                       {"content_type": ctype, "extension": ext})
    data = file.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise ApiError(413, "payload_too_large", "File exceeds 1 MB limit", {"max_bytes": MAX_UPLOAD})
    with store.LOCK:
        s = store.S
        rec = {"id": f"upl-{s.next_upload}", "name": name, "size": len(data), "content_type": ctype,
               "sha256": hashlib.sha256(data).hexdigest()}
        s.next_upload += 1
        s.uploads[rec["id"]] = {**rec, "data": data}
        return rec


@router.get("/upload", summary="List uploaded files")
def list_uploads():
    with store.LOCK:
        items = [{k: v for k, v in u.items() if k != "data"} for u in store.S.uploads.values()]
    return {"items": items, "total": len(items)}


@router.get("/download/{name}", summary="Download an uploaded file or sample.txt/sample.csv/report.pdf")
def download(name: str):
    with store.LOCK:
        up = next((u for u in reversed(list(store.S.uploads.values())) if u["name"] == name), None)
    if up:
        ctype, data = up["content_type"], up["data"]
    elif name in SAMPLES:
        ctype, data = SAMPLES[name]
    else:
        raise ApiError(404, "not_found", "File not found")
    return Response(data, media_type=ctype,
                    headers={"Content-Disposition": f'attachment; filename="{_safe_name(name)}"'})


# ------------------------------------------------------------ redirect / cookies
@router.get("/redirect/{n}", summary="Chain of n redirects ending at /api/v1/health")
def redirect(n: int, code: int = 302):
    if not 1 <= n <= 10:
        raise bad("n", "must be between 1 and 10", "path")
    if code not in (301, 302, 307, 308):
        raise bad("code", "must be one of 301, 302, 307, 308", "query")
    target = "/api/v1/health" if n == 1 else f"/api/v1/redirect/{n - 1}?code={code}"
    return Response(status_code=code, headers={"Location": target})


_COOKIE_RE = r"^[A-Za-z0-9_.-]{0,256}$"


@router.get("/cookies/set", summary="Set a cookie (?name=&value=&httponly=true|false)")
def cookies_set(response: Response, name: str = Query("demo", pattern=r"^[A-Za-z0-9_-]{1,64}$"),
                value: str = Query("1", pattern=_COOKIE_RE), httponly: bool = True):
    response.set_cookie(name, value, httponly=httponly, samesite="lax", path="/")
    return {"set": name, "httponly": httponly}


@router.get("/cookies", summary="Cookies received")
def cookies_get(request: Request):
    return {"cookies": dict(request.cookies)}


@router.get("/cookies/clear", summary="Expire all received cookies")
def cookies_clear(request: Request, response: Response):
    names = list(request.cookies)
    for n in names:
        response.delete_cookie(n, path="/")
    return {"cleared": names}


# ------------------------------------------------------------ content types
@router.get("/content/csv", summary="text/csv")
def c_csv():
    return Response(SAMPLES["sample.csv"][1], media_type="text/csv")


@router.get("/content/xml", summary="application/xml")
def c_xml():
    return Response('<?xml version="1.0"?><items><item id="1">widget</item><item id="2">gadget</item></items>',
                    media_type="application/xml")


@router.get("/content/json", summary="application/json")
def c_json():
    return {"items": [{"id": 1, "name": "widget"}, {"id": 2, "name": "gadget"}]}


@router.get("/content/html", summary="text/html", response_class=HTMLResponse)
def c_html():
    return HTMLResponse("<!doctype html><html><body><h1>Demo</h1><p>Static HTML.</p></body></html>")


@router.get("/content/text", summary="text/plain", response_class=PlainTextResponse)
def c_text():
    return PlainTextResponse("Plain text sample\n")
