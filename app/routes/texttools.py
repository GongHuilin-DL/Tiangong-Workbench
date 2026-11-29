from fastapi import APIRouter

from ..texttools import process_text

router = APIRouter(prefix="/texttools", tags=["texttools"])


@router.post("/process")
def process(body: dict):
    text = str(body.get("text") or "")
    action = str(body.get("action") or "")
    result, note = process_text(text, action, body)
    if result is None:
        return {"ok": False, "error": note or "处理失败"}
    return {"ok": True, "result": result, "note": note or ""}