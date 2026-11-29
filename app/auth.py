import os
import secrets
import time
from datetime import datetime

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from fastapi import Request
from fastapi.responses import JSONResponse

from .config import settings
from .vault import _b64, _decrypt, _derive_key, _encrypt, _unb64

AUTH_FILE = settings.data_dir / "auth.json"
AUTH_VERIFIER = b"TIAN_GONG_AUTH_CHECK_V1"

_tokens = {}


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _load() -> dict:
    if not AUTH_FILE.exists():
        return {"initialized": False}
    import json

    with open(AUTH_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _save(meta: dict) -> None:
    AUTH_FILE.parent.mkdir(parents=True, exist_ok=True)
    import json

    AUTH_FILE.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def is_initialized() -> bool:
    return bool(_load().get("initialized"))


def _issue_token(username: str) -> str:
    token = secrets.token_urlsafe(32)
    _tokens[token] = {"username": username, "created": time.time()}
    return token


def check_token(token: str) -> bool:
    return bool(token) and token in _tokens


def create_admin(username: str, password: str) -> dict:
    if is_initialized():
        return {"ok": False, "error": "管理员已创建，如需重置请删除 data/auth.json"}
    username = (username or "").strip()
    if not username:
        return {"ok": False, "error": "用户名不能为空"}
    if not password or len(password) < 6:
        return {"ok": False, "error": "密码至少 6 位"}
    salt = os.urandom(16)
    key = _derive_key(password, salt)
    meta = {
        "initialized": True,
        "username": username,
        "salt": _b64(salt),
        "verifier": _encrypt(key, AUTH_VERIFIER),
        "createdAt": _now(),
    }
    _save(meta)
    token = _issue_token(username)
    return {"ok": True, "token": token, "username": username}


def login(username: str, password: str) -> dict:
    meta = _load()
    if not meta.get("initialized"):
        return {"ok": False, "error": "请先创建管理员账户"}
    if (username or "").strip() != meta.get("username", ""):
        return {"ok": False, "error": "用户名或密码错误"}
    try:
        key = _derive_key(password or "", _unb64(meta["salt"]))
        if _decrypt(key, meta["verifier"]) != AUTH_VERIFIER:
            return {"ok": False, "error": "用户名或密码错误"}
    except Exception:
        return {"ok": False, "error": "用户名或密码错误"}
    token = _issue_token(meta["username"])
    return {"ok": True, "token": token, "username": meta["username"]}


def logout(token: str) -> dict:
    _tokens.pop(token or "", None)
    return {"ok": True}


def is_local_host(host: str) -> bool:
    return host in ("127.0.0.1", "::1", "localhost", "")


def is_dangerous(path: str) -> bool:
    if path.startswith("/api/system/tools/") and path.endswith("/run"):
        return True
    if path.startswith("/api/commands/") and path.endswith("/run"):
        return True
    if path.startswith("/api/paths/") and path.endswith("/open"):
        return True
    if path == "/api/bookmarks/open":
        return True
    return False


def status(client_host: str) -> dict:
    sec = settings.raw.get("security", {})
    local = is_local_host(client_host)
    return {
        "ok": True,
        "initialized": is_initialized(),
        "mode": "local" if local else "lan",
        "requireLogin": (not local) or bool(sec.get("requireLocalLogin", False)),
    }


async def auth_middleware(request: Request, call_next):
    path = request.url.path
    if not path.startswith("/api/"):
        return await call_next(request)
    if path.startswith("/api/auth/") or path == "/api/health":
        return await call_next(request)
    if path == "/api/settings" and request.method == "GET":
        return await call_next(request)

    host = request.client.host if request.client else ""
    sec = settings.raw.get("security", {})
    local = is_local_host(host)
    require_login = (not local) or bool(sec.get("requireLocalLogin", False))

    if require_login:
        header = request.headers.get("Authorization", "")
        token = header[7:] if header.startswith("Bearer ") else ""
        if not check_token(token):
            return JSONResponse(
                {"ok": False, "error": "未登录或登录已过期，请先登录"},
                status_code=401,
            )
        if not local and not sec.get("allowDangerousOnLan", False) and is_dangerous(path):
            return JSONResponse(
                {
                    "ok": False,
                    "error": "局域网模式下已禁用执行类接口，可在 config/default.yaml 的 allowDangerousOnLan 开启",
                },
                status_code=403,
            )
    return await call_next(request)