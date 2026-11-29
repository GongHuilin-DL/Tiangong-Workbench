from urllib.parse import quote

from fastapi import APIRouter, File, Query, UploadFile
from fastapi.responses import Response

from .. import vault

router = APIRouter(prefix="/vault", tags=["vault"])

MAX_UPLOAD_SIZE = 100 * 1024 * 1024


@router.get("/status")
def status():
    return vault.status()


@router.post("/init")
def init(body: dict):
    return vault.init_vault(
        str(body.get("password") or ""),
        str(body.get("keyFilePath") or ""),
    )


@router.post("/unlock")
def unlock(body: dict):
    return vault.unlock(
        str(body.get("password") or ""),
        str(body.get("keyFile") or ""),
    )


@router.post("/lock")
def lock():
    return vault.lock()


@router.post("/change-mode")
def change_mode(body: dict):
    return vault.change_mode(
        str(body.get("mode") or ""),
        str(body.get("password") or ""),
        str(body.get("keyFilePath") or ""),
    )


@router.get("/texts")
def texts():
    return vault.texts_list()


@router.post("/texts")
def text_add(body: dict):
    return vault.text_add(
        str(body.get("name") or ""),
        str(body.get("content") or ""),
    )


@router.put("/texts/{tid}")
def text_update(tid: str, body: dict):
    return vault.text_update(
        tid,
        str(body.get("name") or ""),
        str(body.get("content") or ""),
    )


@router.delete("/texts")
def text_remove(ids: str = Query(...)):
    return vault.text_delete(ids.split(","))


@router.get("/files")
def files():
    return vault.files_list()


@router.post("/files/encrypt")
async def file_encrypt(file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > MAX_UPLOAD_SIZE:
        return {"ok": False, "error": "文件超过 100MB 上限"}
    return vault.file_encrypt(file.filename or "file.bin", data)


@router.get("/files/{fid}/decrypt")
def file_decrypt(fid: str):
    result = vault.file_decrypt(fid)
    if isinstance(result, dict):
        return result
    name, plain = result
    return Response(
        content=plain,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": "attachment; filename*=UTF-8''" + quote(name)
        },
    )


@router.delete("/files")
def file_remove(ids: str = Query(...)):
    return vault.file_delete(ids.split(","))