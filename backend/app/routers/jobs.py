"""Async jobs: state is computed from elapsed time on read (no threads)."""
from typing import Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

from .. import store
from ..errors import ApiError

router = APIRouter(prefix="/jobs", tags=["jobs"])
QUEUED_S = 0.5
JobStatus = Literal["queued", "running", "completed", "failed", "cancelled"]


class JobIn(BaseModel):
    type: Literal["report", "export", "fail"]
    duration_s: int = Field(5, ge=1, le=30)


def _view(j: dict) -> dict:
    now = store.clock()
    elapsed = now - j["created"]
    run_end = QUEUED_S + j["duration"]
    if j.get("cancelled_at") is not None:
        status, progress, upd = "cancelled", j["cancel_progress"], j["cancelled_at"]
    elif elapsed < QUEUED_S:
        status, progress, upd = "queued", 0, j["created"]
    elif elapsed < run_end:
        status, progress, upd = "running", int(100 * (elapsed - QUEUED_S) / j["duration"]), now
    else:
        status = "failed" if j["type"] == "fail" else "completed"
        progress, upd = (50 if status == "failed" else 100), j["created"] + run_end
    result = error = None
    if status == "completed":
        result = ({"rows": 120, "download": "/api/v1/download/sample.csv"} if j["type"] == "report"
                  else {"file": "sample.csv", "download": "/api/v1/download/sample.csv"})
    elif status == "failed":
        error = {"code": "job_failed", "message": "Job failed as requested (type=fail)"}
    return {"id": j["id"], "type": j["type"], "status": status, "progress": progress,
            "created_at": store.iso(j["created"]), "updated_at": store.iso(upd), "result": result, "error": error}


@router.post("", status_code=202, summary="Submit a job")
def create_job(body: JobIn, response: Response):
    with store.LOCK:
        s = store.S
        jid = f"job-{s.next_job}"
        s.next_job += 1
        s.jobs[jid] = {"id": jid, "type": body.type, "duration": body.duration_s, "created": store.clock()}
        response.headers["Location"] = f"/api/v1/jobs/{jid}"
        return _view(s.jobs[jid])


@router.get("", summary="List jobs")
def list_jobs(status: JobStatus | None = None):
    with store.LOCK:
        items = [_view(j) for j in store.S.jobs.values()]
    if status:
        items = [j for j in items if j["status"] == status]
    return {"items": items, "total": len(items)}


def _get(jid: str) -> dict:
    j = store.S.jobs.get(jid)
    if j is None:
        raise ApiError(404, "not_found", "Job not found")
    return j


@router.get("/{job_id}", summary="Get job")
def get_job(job_id: str):
    with store.LOCK:
        return _view(_get(job_id))


@router.post("/{job_id}/cancel", summary="Cancel job (409 if already finished)")
def cancel_job(job_id: str):
    with store.LOCK:
        j = _get(job_id)
        v = _view(j)
        if v["status"] in ("completed", "failed", "cancelled"):
            raise ApiError(409, "job_finished", f"Job already {v['status']}", {"status": v["status"]})
        j["cancelled_at"], j["cancel_progress"] = store.clock(), v["progress"]
        return _view(j)
