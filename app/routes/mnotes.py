from fastapi import APIRouter, Query

from ..store import create_store

router = APIRouter(prefix="/mnotes", tags=["mnotes"])
store = create_store("mnotes")


def _validate(body: dict):
    if not (body.get("title") or "").strip() and not (body.get("content") or "").strip():
        return "标题和内容不能同时为空"
    return None


def _fields(body: dict) -> dict:
    return {
        "title": (body.get("title") or "").strip(),
        "content": body.get("content") or "",
        "tags": body.get("tags") or [],
    }


@router.get("")
def get_all():
    return {"ok": True, "mnotes": store.load()}


@router.post("")
def create(body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return {"ok": True, "mnote": store.add(_fields(body))}


@router.put("/{nid}")
def update(nid: str, body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return store.update(nid, _fields(body))


@router.delete("")
def remove(ids: str = Query(default=""), all: bool = Query(default=False)):
    if not all and not ids:
        return {"ok": False, "error": "请指定要删除的笔记"}
    return store.delete(ids.split(",") if ids else [], all)