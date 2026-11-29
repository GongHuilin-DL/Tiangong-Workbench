from fastapi import APIRouter, Query

from ..store import create_store

router = APIRouter(prefix="/snippets", tags=["snippets"])
store = create_store("snippets")


def _validate(body: dict):
    if not (body.get("name") or "").strip():
        return "名称不能为空"
    if not (body.get("content") or "").strip():
        return "文本内容不能为空"
    return None


def _fields(body: dict) -> dict:
    return {
        "name": body["name"].strip(),
        "description": (body.get("description") or "").strip(),
        "content": body["content"],
    }


@router.get("")
def get_all():
    return {"ok": True, "snippets": store.load()}


@router.post("")
def create(body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return {"ok": True, "snippet": store.add(_fields(body))}


@router.put("/{sid}")
def update(sid: str, body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return store.update(sid, _fields(body))


@router.delete("")
def remove(ids: str = Query(default=""), all: bool = Query(default=False)):
    if not all and not ids:
        return {"ok": False, "error": "请指定要删除的条目"}
    return store.delete(ids.split(",") if ids else [], all)