import json
import uuid
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

from .config import settings


def create_store(key: str) -> SimpleNamespace:
    """通用 JSON 列表存储工厂：data/<key>.json，供各功能模块复用。

    条目结构：{id, ...业务字段, createdAt, updatedAt}
    """
    data_file: Path = settings.data_dir / f"{key}.json"

    def load() -> list:
        if not data_file.exists():
            return []
        with open(data_file, "r", encoding="utf-8") as fp:
            return json.load(fp).get(key, [])

    def save(items: list) -> None:
        settings.data_dir.mkdir(parents=True, exist_ok=True)
        data_file.write_text(
            json.dumps({key: items}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def add(fields: dict) -> dict:
        item = dict(fields)
        item["id"] = uuid.uuid4().hex[:12]
        item["createdAt"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        item["updatedAt"] = ""
        items = load()
        items.append(item)
        save(items)
        return item

    def update(cid: str, fields: dict) -> dict:
        items = load()
        for it in items:
            if it["id"] == cid:
                for k, v in fields.items():
                    if k not in ("id", "createdAt"):
                        it[k] = v
                it["updatedAt"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                save(items)
                return {"ok": True, "item": it}
        return {"ok": False, "error": "条目不存在"}

    def delete(ids, delete_all: bool) -> dict:
        items = load()
        if delete_all:
            save([])
            return {"ok": True, "deleted": len(items)}
        id_set = {i for i in ids if i}
        remain = [it for it in items if it["id"] not in id_set]
        save(remain)
        return {"ok": True, "deleted": len(items) - len(remain)}

    return SimpleNamespace(load=load, save=save, add=add, update=update, delete=delete)