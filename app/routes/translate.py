from fastapi import APIRouter

from ..translate import LANG_NAMES, PROVIDERS, load_conf, save_conf, translate

router = APIRouter(prefix="/translate", tags=["translate"])


@router.get("/providers")
def providers():
    return {
        "ok": True,
        "providers": [
            {"id": pid, "display": p["display"], "keys": p["keys"]}
            for pid, p in PROVIDERS.items()
        ],
        "langs": LANG_NAMES,
    }


@router.get("/config")
def get_config():
    return {"ok": True, "config": load_conf()}


@router.put("/config")
def put_config(body: dict):
    conf = body.get("config")
    if not isinstance(conf, dict):
        return {"ok": False, "error": "配置格式不正确"}
    return {"ok": True, "config": save_conf(conf)}


@router.post("")
async def do_translate(body: dict):
    return await translate(
        str(body.get("text") or ""),
        str(body.get("from") or "auto"),
        str(body.get("to") or "zh"),
    )