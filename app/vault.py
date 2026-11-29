import base64
import json
import os
import time
import uuid
from datetime import datetime
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from .config import settings

META_FILE = settings.data_dir / "vault_meta.json"
TEXTS_FILE = settings.data_dir / "vault_texts.json"
FILES_DIR = settings.data_dir / "vault_files"
FILES_META = settings.data_dir / "vault_files.json"

VERIFIER_PLAIN = b"TIAN_GONG_VAULT_CHECK_V1"
PBKDF2_ITERATIONS = 600_000
KEY_FILE_SIZE = 32

_state = {"unlocked": False, "key": None, "last_active": 0.0}


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def _unb64(s: str) -> bytes:
    return base64.b64decode(s)


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _derive_key(password: str, salt: bytes) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=PBKDF2_ITERATIONS,
    )
    return kdf.derive(password.encode("utf-8"))


def _encrypt(key: bytes, plaintext: bytes) -> str:
    nonce = os.urandom(12)
    ct = AESGCM(key).encrypt(nonce, plaintext, None)
    return _b64(nonce + ct)


def _decrypt(key: bytes, blob: str) -> bytes:
    raw = _unb64(blob)
    return AESGCM(key).decrypt(raw[:12], raw[12:], None)


def _load_json(path: Path, default: dict) -> dict:
    if not path.exists():
        return dict(default)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def _load_meta() -> dict:
    return _load_json(META_FILE, {"initialized": False})


def _load_texts() -> dict:
    return _load_json(TEXTS_FILE, {"texts": []})


def _load_files() -> dict:
    return _load_json(FILES_META, {"files": []})


def _check_auto_lock() -> None:
    auto = int(settings.raw.get("vault", {}).get("autoLockMinutes", 15))
    if (
        _state["unlocked"]
        and auto > 0
        and time.time() - _state["last_active"] > auto * 60
    ):
        lock()


def _touch() -> None:
    _state["last_active"] = time.time()


def _require_unlocked():
    _check_auto_lock()
    if not _state["unlocked"]:
        return {"ok": False, "error": "保险箱未解锁"}
    _touch()
    return None


def status() -> dict:
    meta = _load_meta()
    if not meta.get("initialized"):
        return {"ok": True, "state": "uninitialized"}
    _check_auto_lock()
    return {
        "ok": True,
        "state": "unlocked" if _state["unlocked"] else "locked",
        "keyMode": meta.get("keyMode"),
        "keyFilePath": meta.get("keyFilePath", ""),
    }


def _resolve_key_file(path_str: str, create: bool):
    """读取密钥文件；不存在且 create=True 时生成新的。"""
    if not path_str.strip():
        return None, "请提供密钥文件路径"
    p = Path(path_str.strip())
    if p.exists():
        key = p.read_bytes()
        if len(key) != KEY_FILE_SIZE:
            return None, "密钥文件必须恰好 32 字节"
        return key, None
    if not create:
        return None, f"找不到密钥文件：{p}"
    p.parent.mkdir(parents=True, exist_ok=True)
    key = os.urandom(KEY_FILE_SIZE)
    p.write_bytes(key)
    return key, None


def _set_session_key(key: bytes) -> None:
    _state.update(unlocked=True, key=key, last_active=time.time())


def init_vault(password: str = "", key_file_path: str = "") -> dict:
    meta = _load_meta()
    if meta.get("initialized"):
        return {"ok": False, "error": "保险箱已初始化，如需重置请删除 data/vault_meta.json"}
    if password:
        salt = os.urandom(16)
        key = _derive_key(password, salt)
        meta = {
            "initialized": True,
            "keyMode": "password",
            "salt": _b64(salt),
            "createdAt": _now(),
        }
    elif key_file_path:
        key, err = _resolve_key_file(key_file_path, create=True)
        if err:
            return {"ok": False, "error": err}
        meta = {
            "initialized": True,
            "keyMode": "file",
            "keyFilePath": str(Path(key_file_path.strip())),
            "createdAt": _now(),
        }
    else:
        return {"ok": False, "error": "请设置主密码，或提供密钥文件路径"}
    meta["verifier"] = _encrypt(key, VERIFIER_PLAIN)
    _save_json(META_FILE, meta)
    _save_json(TEXTS_FILE, {"texts": []})
    _save_json(FILES_META, {"files": []})
    _set_session_key(key)
    return {"ok": True, "keyFilePath": meta.get("keyFilePath", "")}


def unlock(password: str = "", key_file: str = "") -> dict:
    meta = _load_meta()
    if not meta.get("initialized"):
        return {"ok": False, "error": "请先初始化保险箱"}
    if meta.get("keyMode") == "password":
        if not password:
            return {"ok": False, "error": "请输入主密码"}
        key = _derive_key(password, _unb64(meta["salt"]))
    else:
        key, err = _resolve_key_file(key_file or meta.get("keyFilePath", ""), create=False)
        if err:
            return {"ok": False, "error": err}
    try:
        if _decrypt(key, meta["verifier"]) != VERIFIER_PLAIN:
            return {"ok": False, "error": "主密码错误或密钥文件不匹配"}
    except Exception:
        return {"ok": False, "error": "主密码错误或密钥文件不匹配"}
    _set_session_key(key)
    return {"ok": True}


def lock() -> dict:
    _state.update(unlocked=False, key=None)
    return {"ok": True}


def change_mode(mode: str, password: str = "", key_file_path: str = "") -> dict:
    err = _require_unlocked()
    if err:
        return err
    old_key = _state["key"]
    meta = _load_meta()
    if mode == "password":
        if not password:
            return {"ok": False, "error": "请输入新主密码"}
        salt = os.urandom(16)
        new_key = _derive_key(password, salt)
        meta.update(keyMode="password", salt=_b64(salt))
        meta.pop("keyFilePath", None)
    elif mode == "file":
        new_key, err = _resolve_key_file(key_file_path, create=True)
        if err:
            return {"ok": False, "error": err}
        meta.update(keyMode="file", keyFilePath=str(Path(key_file_path.strip())))
        meta.pop("salt", None)
    else:
        return {"ok": False, "error": "密钥方式必须是 password / file"}
    meta["verifier"] = _encrypt(new_key, VERIFIER_PLAIN)
    _save_json(META_FILE, meta)

    texts = _load_texts()
    for t in texts["texts"]:
        plain = _decrypt(old_key, t["cipher"])
        t["cipher"] = _encrypt(new_key, plain)
    _save_json(TEXTS_FILE, texts)

    files = _load_files()
    for f in files["files"]:
        fp = Path(f["path"])
        if not fp.exists():
            continue
        blob = fp.read_bytes()
        plain = AESGCM(old_key).decrypt(blob[:12], blob[12:], None)
        nonce = os.urandom(12)
        fp.write_bytes(nonce + AESGCM(new_key).encrypt(nonce, plain, None))
    _save_json(FILES_META, files)

    _state["key"] = new_key
    return {"ok": True, "keyFilePath": meta.get("keyFilePath", "")}


def texts_list() -> dict:
    err = _require_unlocked()
    if err:
        return err
    out = []
    for t in _load_texts()["texts"]:
        try:
            content = _decrypt(_state["key"], t["cipher"]).decode("utf-8")
        except Exception:
            content = "<解密失败>"
        out.append({
            "id": t["id"],
            "name": t["name"],
            "content": content,
            "createdAt": t.get("createdAt", ""),
            "updatedAt": t.get("updatedAt", ""),
        })
    return {"ok": True, "texts": out}


def text_add(name: str, content: str) -> dict:
    err = _require_unlocked()
    if err:
        return err
    name = name.strip()
    if not name:
        return {"ok": False, "error": "条目名称不能为空"}
    if not content:
        return {"ok": False, "error": "内容不能为空"}
    item = {
        "id": uuid.uuid4().hex[:12],
        "name": name,
        "cipher": _encrypt(_state["key"], content.encode("utf-8")),
        "createdAt": _now(),
        "updatedAt": "",
    }
    data = _load_texts()
    data["texts"].append(item)
    _save_json(TEXTS_FILE, data)
    return {"ok": True, "id": item["id"]}


def text_update(tid: str, name: str, content: str) -> dict:
    err = _require_unlocked()
    if err:
        return err
    name = name.strip()
    if not name:
        return {"ok": False, "error": "条目名称不能为空"}
    if not content:
        return {"ok": False, "error": "内容不能为空"}
    data = _load_texts()
    for t in data["texts"]:
        if t["id"] == tid:
            t["name"] = name
            t["cipher"] = _encrypt(_state["key"], content.encode("utf-8"))
            t["updatedAt"] = _now()
            _save_json(TEXTS_FILE, data)
            return {"ok": True}
    return {"ok": False, "error": "条目不存在"}


def text_delete(ids) -> dict:
    err = _require_unlocked()
    if err:
        return err
    data = _load_texts()
    id_set = {i for i in ids if i}
    before = len(data["texts"])
    data["texts"] = [t for t in data["texts"] if t["id"] not in id_set]
    _save_json(TEXTS_FILE, data)
    return {"ok": True, "deleted": before - len(data["texts"])}


def files_list() -> dict:
    err = _require_unlocked()
    if err:
        return err
    files = _load_files()["files"]
    return {
        "ok": True,
        "files": [
            {
                "id": f["id"],
                "name": f["name"],
                "size": f.get("size", 0),
                "createdAt": f.get("createdAt", ""),
            }
            for f in files
        ],
    }


def file_encrypt(name: str, data: bytes) -> dict:
    err = _require_unlocked()
    if err:
        return err
    if not data:
        return {"ok": False, "error": "文件内容为空"}
    fid = uuid.uuid4().hex[:12]
    FILES_DIR.mkdir(parents=True, exist_ok=True)
    nonce = os.urandom(12)
    blob = nonce + AESGCM(_state["key"]).encrypt(nonce, data, None)
    store = FILES_DIR / (fid + ".tgenc")
    store.write_bytes(blob)
    item = {
        "id": fid,
        "name": name or "file.bin",
        "path": str(store),
        "size": len(data),
        "createdAt": _now(),
    }
    files = _load_files()
    files["files"].append(item)
    _save_json(FILES_META, files)
    return {
        "ok": True,
        "file": {"id": fid, "name": item["name"], "size": item["size"], "createdAt": item["createdAt"]},
    }


def file_decrypt(fid: str):
    err = _require_unlocked()
    if err:
        return err
    f = next((x for x in _load_files()["files"] if x["id"] == fid), None)
    if not f:
        return {"ok": False, "error": "文件不存在"}
    fp = Path(f["path"])
    if not fp.exists():
        return {"ok": False, "error": "加密文件数据缺失"}
    try:
        blob = fp.read_bytes()
        plain = AESGCM(_state["key"]).decrypt(blob[:12], blob[12:], None)
    except Exception:
        return {"ok": False, "error": "解密失败：数据可能已损坏"}
    return f["name"], plain


def file_delete(ids) -> dict:
    err = _require_unlocked()
    if err:
        return err
    files = _load_files()
    id_set = {i for i in ids if i}
    removed = [f for f in files["files"] if f["id"] in id_set]
    files["files"] = [f for f in files["files"] if f["id"] not in id_set]
    _save_json(FILES_META, files)
    for f in removed:
        try:
            Path(f["path"]).unlink(missing_ok=True)
        except OSError:
            pass
    return {"ok": True, "deleted": len(removed)}