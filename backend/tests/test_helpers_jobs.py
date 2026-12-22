import time

from app import store

A = "/api/v1"


def test_status(c):
    assert c.get(f"{A}/status/200").json() == {"status": 200}
    r = c.get(f"{A}/status/418")
    assert r.status_code == 418
    for code in (204, 304):
        r = c.get(f"{A}/status/{code}")
        assert r.status_code == code and r.content == b""
    r = c.get(f"{A}/status/101")
    assert r.status_code == 200 and r.headers["x-simulated-status"] == "101"
    for code in (99, 600):
        assert c.get(f"{A}/status/{code}").status_code == 422


def test_delay(c):
    t = time.time()
    r = c.get(f"{A}/delay/100").json()
    assert r == {"requested_ms": 100, "delayed_ms": 100, "capped": False} and time.time() - t >= 0.1
    assert c.get(f"{A}/delay/-1").status_code == 422


def test_delay_cap(c, monkeypatch):
    import asyncio
    slept = []

    async def fake(s):
        slept.append(s)
    monkeypatch.setattr(asyncio, "sleep", fake)
    r = c.get(f"{A}/delay/99999").json()
    assert r["delayed_ms"] == 10000 and r["capped"] is True and slept == [10.0]


def test_echo(c):
    r = c.post(f"{A}/echo?a=1&a=2&b=x", json={"k": 1},
               headers={"Authorization": "Bearer secret", "Cookie": "s=1", "X-Foo": "bar"}).json()
    assert r["method"] == "POST" and r["query"] == {"a": ["1", "2"], "b": "x"} and r["json"] == {"k": 1}
    assert r["headers"]["authorization"] == "[redacted]" and r["headers"]["cookie"] == "[redacted]"
    assert r["headers"]["x-foo"] == "bar" and "secret" not in str(r)
    r = c.put(f"{A}/echo", content="hello", headers={"Content-Type": "text/plain"}).json()
    assert r["body"] == "hello" and r["json"] is None and r["content_type"] == "text/plain"
    assert c.get(f"{A}/echo").json()["method"] == "GET"


def test_flaky_deterministic(c):
    def run():
        c.post(f"{A}/admin/reset")
        return [c.get(f"{A}/flaky?fail_rate=0.5&seed=7").status_code for _ in range(20)]
    a, b = run(), run()
    assert a == b and set(a) == {200, 500}
    assert all(c.get(f"{A}/flaky?fail_rate=0").status_code == 200 for _ in range(5))
    assert all(c.get(f"{A}/flaky?fail_rate=1").status_code == 500 for _ in range(5))
    assert c.get(f"{A}/flaky?fail_rate=2").status_code == 422
    assert c.get(f"{A}/flaky?fail_rate=1").json()["error"]["code"] == "flaky_failure"


def test_large_and_random(c):
    assert len(c.get(f"{A}/large?kb=3").content) == 3072
    assert c.get(f"{A}/large?kb=0").status_code == 422 and c.get(f"{A}/large?kb=10241").status_code == 422
    assert c.get(f"{A}/random-json?seed=5").json() == c.get(f"{A}/random-json?seed=5").json()
    assert c.get(f"{A}/random-json?seed=5").json() != c.get(f"{A}/random-json?seed=6").json()
    assert c.get(f"{A}/random-json?seed=x").status_code == 422


def test_rate_limit(c):
    rs = [c.get(f"{A}/limited") for _ in range(6)]
    assert [r.status_code for r in rs] == [200] * 5 + [429]
    assert rs[0].headers["x-ratelimit-remaining"] == "4" and rs[0].headers["x-ratelimit-limit"] == "5"
    assert int(rs[5].headers["retry-after"]) >= 1 and rs[5].json()["error"]["code"] == "rate_limited"
    assert c.get(f"{A}/limited", headers={"X-Client-Id": "other"}).status_code == 200
    store.clock = lambda: time.time() + 11
    assert c.get(f"{A}/limited").status_code == 200
    c.post(f"{A}/admin/reset")


def test_upload_download(c):
    r = c.post(f"{A}/upload", files={"file": ("a.txt", b"hello", "text/plain")})
    assert r.status_code == 201
    body = r.json()
    assert body["size"] == 5 and len(body["sha256"]) == 64 and body["name"] == "a.txt"
    assert c.get(f"{A}/upload").json()["total"] == 1
    d = c.get(f"{A}/download/a.txt")
    assert d.content == b"hello" and 'attachment; filename="a.txt"' in d.headers["content-disposition"]
    assert c.post(f"{A}/upload", files={"file": ("a.png", b"x", "image/png")}).status_code == 201
    assert c.post(f"{A}/upload", files={"file": ("a.exe", b"x", "text/plain")}).status_code == 415
    assert c.post(f"{A}/upload", files={"file": ("a.txt", b"x", "application/zip")}).status_code == 415
    big = c.post(f"{A}/upload", files={"file": ("b.txt", b"x" * (1024 * 1024 + 1), "text/plain")})
    assert big.status_code == 413
    ok = c.post(f"{A}/upload", files={"file": ("b.csv", b"x" * (1024 * 1024), "text/csv")})
    assert ok.status_code == 201
    assert c.post(f"{A}/upload", data={"x": "1"}).status_code == 422
    c.post(f"{A}/admin/reset")
    assert c.get(f"{A}/upload").json()["total"] == 0


def test_download_samples(c):
    for name, ctype in (("sample.txt", "text/plain"), ("sample.csv", "text/csv"), ("report.pdf", "application/pdf")):
        r = c.get(f"{A}/download/{name}")
        assert r.status_code == 200 and r.headers["content-type"].startswith(ctype)
        assert "attachment" in r.headers["content-disposition"]
    assert c.get(f"{A}/download/report.pdf").content.startswith(b"%PDF")
    assert c.get(f"{A}/download/nope.txt").status_code == 404


def test_redirects(c):
    r = c.get(f"{A}/redirect/3", follow_redirects=False)
    assert r.status_code == 302 and r.headers["location"] == f"{A}/redirect/2?code=302"
    r = c.get(f"{A}/redirect/1?code=307", follow_redirects=False)
    assert r.status_code == 307 and r.headers["location"] == f"{A}/health"
    r = c.get(f"{A}/redirect/10?code=301", follow_redirects=True)
    assert r.status_code == 200 and r.json()["status"] == "ok" and len(r.history) == 10
    assert c.get(f"{A}/redirect/0").status_code == 422 and c.get(f"{A}/redirect/11").status_code == 422
    assert c.get(f"{A}/redirect/2?code=303").status_code == 422


def test_cookies(c):
    r = c.get(f"{A}/cookies/set?name=foo&value=bar")
    assert "HttpOnly" in r.headers["set-cookie"] and "foo=bar" in r.headers["set-cookie"]
    assert c.get(f"{A}/cookies").json() == {"cookies": {"foo": "bar"}}
    r = c.get(f"{A}/cookies/set?name=baz&value=1&httponly=false")
    assert "HttpOnly" not in r.headers["set-cookie"]
    assert c.get(f"{A}/cookies/clear").json()["cleared"] == ["foo", "baz"]
    assert c.get(f"{A}/cookies").json() == {"cookies": {}}
    assert c.get(f"{A}/cookies/set?name=a b").status_code == 422


def test_content_types(c):
    for kind, ctype in (("csv", "text/csv"), ("xml", "application/xml"), ("json", "application/json"),
                        ("html", "text/html"), ("text", "text/plain")):
        r = c.get(f"{A}/content/{kind}")
        assert r.status_code == 200 and r.headers["content-type"].startswith(ctype), kind


def test_xss_reflect(c, admin):
    payload = "<script>alert(1)</script>"
    r = c.get(f"{A}/echo-html", params={"name": payload})
    assert payload not in r.text and "&lt;script&gt;" in r.text and r.headers["content-type"].startswith("text/html")
    c.post(f"{A}/admin/defects", json={"enabled": True, "defects": ["xss_reflect"]}, headers=admin)
    assert payload in c.get(f"{A}/echo-html", params={"name": payload}).text


# ------------------------------------------------------------ jobs
def _job(c, **body):
    r = c.post(f"{A}/jobs", json=body)
    assert r.status_code == 202, r.text
    return r


def test_job_lifecycle(c):
    base = time.time()
    store.clock = lambda: base
    r = _job(c, type="report", duration_s=10)
    j = r.json()
    assert j["status"] == "queued" and r.headers["location"] == f"{A}/jobs/{j['id']}"
    assert set(j) >= {"id", "type", "status", "progress", "created_at", "updated_at", "result", "error"}
    store.clock = lambda: base + 5.5
    j = c.get(f"{A}/jobs/{j['id']}").json()
    assert j["status"] == "running" and j["progress"] == 50 and j["result"] is None
    store.clock = lambda: base + 11
    j = c.get(f"{A}/jobs/{j['id']}").json()
    assert j["status"] == "completed" and j["progress"] == 100 and j["result"]["rows"] == 120
    assert c.post(f"{A}/jobs/{j['id']}/cancel").status_code == 409
    assert c.get(f"{A}/jobs?status=completed").json()["total"] == 1
    assert c.get(f"{A}/jobs?status=queued").json()["total"] == 0


def test_job_fail_and_cancel(c):
    base = time.time()
    store.clock = lambda: base
    fid = _job(c, type="fail", duration_s=1).json()["id"]
    cid = _job(c, type="export", duration_s=20).json()["id"]
    store.clock = lambda: base + 2
    f = c.get(f"{A}/jobs/{fid}").json()
    assert f["status"] == "failed" and f["error"]["code"] == "job_failed"
    r = c.post(f"{A}/jobs/{cid}/cancel")
    assert r.status_code == 200 and r.json()["status"] == "cancelled"
    store.clock = lambda: base + 100
    assert c.get(f"{A}/jobs/{cid}").json()["status"] == "cancelled"
    assert c.post(f"{A}/jobs/{cid}/cancel").status_code == 409


def test_job_errors(c):
    assert c.get(f"{A}/jobs/nope").status_code == 404
    assert c.post(f"{A}/jobs/nope/cancel").status_code == 404
    assert c.post(f"{A}/jobs", json={"type": "x"}).status_code == 422
    assert c.post(f"{A}/jobs", json={"type": "report", "duration_s": 31}).status_code == 422
    assert c.post(f"{A}/jobs", json={"type": "report", "duration_s": 0}).status_code == 422
    assert c.get(f"{A}/jobs?status=bogus").status_code == 422
    assert _job(c, type="report").json()["id"] == "job-1"
