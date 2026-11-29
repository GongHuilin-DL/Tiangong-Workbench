from fastapi import APIRouter

from ..codetools import diff_texts, format_code
from ..lang_support import DIFF_LANGUAGES, FORMAT_LANGUAGES

router = APIRouter(prefix="/codetools", tags=["codetools"])


@router.get("/languages")
def languages():
    return {"ok": True, "diff": DIFF_LANGUAGES, "format": FORMAT_LANGUAGES}


@router.post("/diff")
def diff(body: dict):
    result, err = diff_texts(
        str(body.get("left") or ""),
        str(body.get("right") or ""),
        str(body.get("language") or "plaintext"),
        bool(body.get("ignoreComments", False)),
        bool(body.get("ignoreWhitespace", False)),
    )
    if result is None:
        return {"ok": False, "error": err}
    return {"ok": True, **result}


@router.post("/format")
def format_route(body: dict):
    result, err = format_code(
        str(body.get("text") or ""),
        str(body.get("language") or ""),
    )
    if result is None:
        return {"ok": False, "error": err}
    return {"ok": True, "result": result}