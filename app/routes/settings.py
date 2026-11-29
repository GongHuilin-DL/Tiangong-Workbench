from fastapi import APIRouter, HTTPException

from ..config import settings

router = APIRouter(tags=["settings"])


@router.get("/settings")
def get_user_config():
    return settings.load_user_config()


@router.put("/settings")
def update_user_config(cfg: dict):
    if not isinstance(cfg, dict) or "theme" not in cfg:
        raise HTTPException(status_code=400, detail="配置格式不正确：必须包含 theme 字段")
    saved = settings.save_user_config(cfg)
    return {"ok": True, "config": saved}