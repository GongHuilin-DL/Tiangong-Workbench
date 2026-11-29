import platform
import subprocess
from pathlib import Path

from fastapi import APIRouter, Query

from ..store import create_store

router = APIRouter(prefix="/paths", tags=["paths"])
store = create_store("paths")


def _validate(body: dict):
    if not (body.get("name") or "").strip():
        return "名称不能为空"
    if not (body.get("path") or "").strip():
        return "路径不能为空"
    return None


def _fields(body: dict) -> dict:
    return {
        "name": body["name"].strip(),
        "description": (body.get("description") or "").strip(),
        "path": body["path"].strip(),
    }


@router.get("")
def get_all():
    return {"ok": True, "paths": store.load()}


@router.post("")
def create(body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return {"ok": True, "path": store.add(_fields(body))}


@router.put("/{pid}")
def update(pid: str, body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return store.update(pid, _fields(body))


@router.delete("")
def remove(ids: str = Query(default=""), all: bool = Query(default=False)):
    if not all and not ids:
        return {"ok": False, "error": "请指定要删除的条目"}
    return store.delete(ids.split(",") if ids else [], all)


@router.post("/{pid}/open")
def open_in_explorer(pid: str):
    item = next((it for it in store.load() if it["id"] == pid), None)
    if not item:
        return {"ok": False, "error": "条目不存在"}
    p = Path(item["path"])
    if not p.exists():
        return {"ok": False, "error": f"路径不存在：{item['path']}"}
    if platform.system() == "Windows":
        if p.is_file():
            subprocess.Popen(["explorer.exe", "/select,", str(p)])
        else:
            subprocess.Popen(["explorer.exe", str(p)])
        return {"ok": True, "executed": True}
    argv = (
        ["explorer.exe", "/select,", str(p)] if p.is_file() else ["explorer.exe", str(p)]
    )
    return {
        "ok": True,
        "executed": False,
        "argv": argv,
        "note": "非 Windows 平台仅返回组装结果，不实际打开资源管理器",
    }