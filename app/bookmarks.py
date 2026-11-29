import json
import uuid

from .config import ROOT, settings

DATA_FILE = settings.data_dir / "bookmarks.json"
BUILTIN_FILE = ROOT / "config" / "builtin_bookmarks.json"
OPTIONAL_FILE = ROOT / "config" / "optional_bookmarks.json"


def _load() -> dict:
    if not DATA_FILE.exists():
        _init_from_builtin()
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _save(data: dict) -> None:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    DATA_FILE.write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def _init_from_builtin() -> None:
    with open(BUILTIN_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    _save(data)


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


def get_all() -> dict:
    data = _load()
    cats = sorted(data.get("categories", []), key=lambda c: c.get("order", 0))
    sites = sorted(data.get("sites", []), key=lambda s: s.get("order", 0))
    return {"ok": True, "categories": cats, "sites": sites}


def add_category(name: str) -> dict:
    name = name.strip()
    if not name:
        return {"ok": False, "error": "分类名不能为空"}
    data = _load()
    if any(c["name"] == name for c in data["categories"]):
        return {"ok": False, "error": "分类已存在"}
    cat = {
        "id": _new_id(),
        "name": name,
        "order": max((c.get("order", 0) for c in data["categories"]), default=0) + 1,
    }
    data["categories"].append(cat)
    _save(data)
    return {"ok": True, "category": cat}


def rename_category(cid: str, name: str) -> dict:
    name = name.strip()
    if not name:
        return {"ok": False, "error": "分类名不能为空"}
    data = _load()
    for c in data["categories"]:
        if c["id"] == cid:
            c["name"] = name
            _save(data)
            return {"ok": True, "category": c}
    return {"ok": False, "error": "分类不存在"}


def delete_category(cid: str) -> dict:
    data = _load()
    cats = [c for c in data["categories"] if c["id"] == cid]
    if not cats:
        return {"ok": False, "error": "分类不存在"}
    data["categories"] = [c for c in data["categories"] if c["id"] != cid]
    before = len(data["sites"])
    data["sites"] = [s for s in data["sites"] if s.get("categoryId") != cid]
    _save(data)
    return {"ok": True, "deletedSites": before - len(data["sites"])}


def add_site(category_id: str, name: str, url: str, desc: str = "") -> dict:
    name = name.strip()
    url = url.strip()
    if not name:
        return {"ok": False, "error": "名称不能为空"}
    if not url:
        return {"ok": False, "error": "网址不能为空"}
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    data = _load()
    if not any(c["id"] == category_id for c in data["categories"]):
        return {"ok": False, "error": "分类不存在"}
    siblings = [s for s in data["sites"] if s.get("categoryId") == category_id]
    site = {
        "id": _new_id(),
        "categoryId": category_id,
        "name": name,
        "url": url,
        "desc": (desc or "").strip(),
        "order": max((s.get("order", 0) for s in siblings), default=0) + 1,
    }
    data["sites"].append(site)
    _save(data)
    return {"ok": True, "site": site}


def update_site(sid: str, fields: dict) -> dict:
    data = _load()
    for s in data["sites"]:
        if s["id"] == sid:
            if "name" in fields and not fields["name"].strip():
                return {"ok": False, "error": "名称不能为空"}
            if "url" in fields:
                u = fields["url"].strip()
                if not u:
                    return {"ok": False, "error": "网址不能为空"}
                if not u.startswith(("http://", "https://")):
                    u = "https://" + u
                s["url"] = u
            if "name" in fields:
                s["name"] = fields["name"].strip()
            if "desc" in fields:
                s["desc"] = (fields["desc"] or "").strip()
            if "categoryId" in fields:
                if not any(c["id"] == fields["categoryId"] for c in data["categories"]):
                    return {"ok": False, "error": "目标分类不存在"}
                s["categoryId"] = fields["categoryId"]
            _save(data)
            return {"ok": True, "site": s}
    return {"ok": False, "error": "网址不存在"}


def delete_sites(ids) -> dict:
    data = _load()
    id_set = {i for i in ids if i}
    before = len(data["sites"])
    data["sites"] = [s for s in data["sites"] if s["id"] not in id_set]
    _save(data)
    return {"ok": True, "deleted": before - len(data["sites"])}


def reorder_site(sid: str, direction: str) -> dict:
    """同分类内上移/下移：与相邻网址交换 order。"""
    if direction not in ("up", "down"):
        return {"ok": False, "error": "方向必须是 up / down"}
    data = _load()
    site = next((s for s in data["sites"] if s["id"] == sid), None)
    if not site:
        return {"ok": False, "error": "网址不存在"}
    siblings = sorted(
        [s for s in data["sites"] if s.get("categoryId") == site["categoryId"]],
        key=lambda x: x.get("order", 0),
    )
    idx = next(i for i, s in enumerate(siblings) if s["id"] == sid)
    if direction == "up" and idx == 0:
        return {"ok": True, "moved": False}
    if direction == "down" and idx == len(siblings) - 1:
        return {"ok": True, "moved": False}
    other = siblings[idx - 1] if direction == "up" else siblings[idx + 1]
    site["order"], other["order"] = other.get("order", 0), site.get("order", 0)
    _save(data)
    return {"ok": True, "moved": True}


def import_optional() -> dict:
    """导入 G-K 可选包：分类已存在则并入其网址，否则新建分类。"""
    with open(OPTIONAL_FILE, "r", encoding="utf-8") as f:
        pkg = json.load(f)
    data = _load()
    added_cats = 0
    added_sites = 0
    for cat in pkg.get("categories", []):
        existing = next(
            (c for c in data["categories"] if c["name"] == cat["name"]), None
        )
        if existing:
            cid = existing["id"]
        else:
            cid = _new_id()
            data["categories"].append({
                "id": cid,
                "name": cat["name"],
                "order": max((c.get("order", 0) for c in data["categories"]), default=0) + 1,
            })
            added_cats += 1
        for site in pkg.get("sites", []):
            if site.get("categoryId") != cat["id"]:
                continue
            if any(s["url"] == site["url"] and s["categoryId"] == cid for s in data["sites"]):
                continue
            siblings = [s for s in data["sites"] if s.get("categoryId") == cid]
            data["sites"].append({
                "id": _new_id(),
                "categoryId": cid,
                "name": site["name"],
                "url": site["url"],
                "desc": site.get("desc", ""),
                "order": max((s.get("order", 0) for s in siblings), default=0) + 1,
            })
            added_sites += 1
    _save(data)
    return {"ok": True, "addedCategories": added_cats, "addedSites": added_sites}