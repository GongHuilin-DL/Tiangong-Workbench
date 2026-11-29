from datetime import datetime

from fastapi import APIRouter, Query

from ..store import create_store

router = APIRouter(prefix="/notes", tags=["notes"])
store = create_store("notes")

STATUS = ("todo", "doing", "done")


def _today() -> str:
    return datetime.now().strftime("%Y-%m-%d")


@router.get("")
def get_notes(date: str = ""):
    d = date.strip() or _today()
    items = [n for n in store.load() if n.get("date") == d]
    items.sort(key=lambda x: x.get("createdAt", ""))
    return {"ok": True, "date": d, "notes": items}


@router.get("/dates")
def get_dates():
    dates = sorted({n.get("date") for n in store.load() if n.get("date")}, reverse=True)
    return {"ok": True, "dates": dates}


@router.get("/search")
def search(keyword: str = Query(...)):
    kw = keyword.strip().lower()
    if not kw:
        return {"ok": False, "error": "请输入关键词"}
    hits = [n for n in store.load() if kw in n.get("content", "").lower()]
    hits.sort(key=lambda x: x.get("date", ""), reverse=True)
    return {"ok": True, "notes": hits}


@router.post("")
def create(body: dict):
    content = (body.get("content") or "").strip()
    if not content:
        return {"ok": False, "error": "内容不能为空"}
    date = (body.get("date") or "").strip() or _today()
    item = store.add({"content": content, "status": "todo", "date": date})
    return {"ok": True, "note": item}


@router.put("/{nid}")
def update(nid: str, body: dict):
    fields = {}
    if "content" in body:
        content = (body.get("content") or "").strip()
        if not content:
            return {"ok": False, "error": "内容不能为空"}
        fields["content"] = content
    if body.get("status") in STATUS:
        fields["status"] = body["status"]
    if not fields:
        return {"ok": False, "error": "没有可更新的字段"}
    return store.update(nid, fields)


@router.delete("")
def remove(
    ids: str = Query(default=""),
    date: str = Query(default=""),
    all: bool = Query(default=False),
):
    items = store.load()
    if all and date.strip():
        remain = [n for n in items if n.get("date") != date.strip()]
        store.save(remain)
        return {"ok": True, "deleted": len(items) - len(remain)}
    if all:
        store.save([])
        return {"ok": True, "deleted": len(items)}
    if not ids:
        return {"ok": False, "error": "请指定要删除的事项"}
    id_set = {i for i in ids.split(",") if i}
    remain = [n for n in items if n["id"] not in id_set]
    store.save(remain)
    return {"ok": True, "deleted": len(items) - len(remain)}