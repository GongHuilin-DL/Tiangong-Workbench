import json
import platform
import re
import shutil
import subprocess
import uuid
from datetime import datetime
from pathlib import Path

from .config import settings
from .conda import detect_conda

VALID_TYPES = ("cmd", "powershell", "conda")
CREATE_NEW_CONSOLE = 0x00000010


def _data_file() -> Path:
    return settings.data_dir / "commands.json"


def _load() -> list:
    f = _data_file()
    if not f.exists():
        return []
    with open(f, "r", encoding="utf-8") as fp:
        return json.load(fp).get("commands", [])


def _save(items: list) -> None:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    _data_file().write_text(
        json.dumps({"commands": items}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def list_commands() -> list:
    return _load()


def add_command(type_: str, name: str, description: str, command: str, conda_env: str = "") -> dict:
    item = {
        "id": uuid.uuid4().hex[:12],
        "type": type_,
        "name": name.strip(),
        "description": (description or "").strip(),
        "command": command.strip(),
        "condaEnv": (conda_env or "").strip(),
        "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "updatedAt": "",
    }
    items = _load()
    items.append(item)
    _save(items)
    return item


def update_command(cid: str, type_: str, name: str, description: str, command: str, conda_env: str = "") -> dict:
    items = _load()
    for it in items:
        if it["id"] == cid:
            it["type"] = type_
            it["name"] = name.strip()
            it["description"] = (description or "").strip()
            it["command"] = command.strip()
            it["condaEnv"] = (conda_env or "").strip()
            it["updatedAt"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            _save(items)
            return {"ok": True, "command": it}
    return {"ok": False, "error": "命令不存在"}


def delete_commands(ids, delete_all: bool) -> dict:
    items = _load()
    if delete_all:
        _save([])
        return {"ok": True, "deleted": len(items)}
    id_set = {i for i in ids if i}
    remain = [it for it in items if it["id"] not in id_set]
    _save(remain)
    return {"ok": True, "deleted": len(items) - len(remain)}


def conda_envs() -> dict:
    info = detect_conda()
    if not info.get("found"):
        return {"ok": True, "found": False, "envs": []}
    root = info.get("root")
    if not root:
        manual = str(settings.raw.get("conda", {}).get("manual_cmd") or "")
        m = re.search(
            r'([A-Za-z]:\\[^\s"\']+activate\.bat)\s+([A-Za-z]:\\[^\s"\']+)', manual
        )
        if not m:
            return {"ok": True, "found": True, "envs": ["base"],
                    "note": "手填模式下无法列出环境，仅可选 base"}
        root = m.group(2)
    envs = ["base"]
    envs_dir = Path(root) / "envs"
    if envs_dir.is_dir():
        envs += sorted(
            p.name for p in envs_dir.iterdir() if p.is_dir() and not p.name.startswith(".")
        )
    return {"ok": True, "found": True, "envs": envs}


def _terminal_mode() -> str:
    return settings.raw.get("commands", {}).get("terminal", "auto")


def _wt_path():
    p = shutil.which("wt.exe") or shutil.which("wt")
    if p:
        return p
    cand = Path(os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WindowsApps\wt.exe")) if False else None
    import os as _os
    cand = Path(_os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WindowsApps\wt.exe"))
    return str(cand) if cand.exists() else None


def _build_argv(item: dict, info: dict):
    title = f"天工台 - {item['name']}"
    t = item["type"]
    if t == "cmd":
        return ["cmd.exe", "/K", f"title {title} && {item['command']}"]
    if t == "powershell":
        ps = f"$Host.UI.RawUI.WindowTitle='{title}'; {item['command']}"
        return ["powershell.exe", "-NoExit", "-Command", ps]
    root = info.get("root")
    if root:
        activate = f'"{root}\\Scripts\\activate.bat" "{root}"'
        env_part = f"conda activate {item['condaEnv']} && " if item.get("condaEnv") else ""
        return [
            "cmd.exe",
            "/K",
            f"title {title} && {activate} && {env_part}{item['command']}",
        ]
    return None


def _manual_conda_shell(item: dict) -> str:
    manual = str(settings.raw.get("conda", {}).get("manual_cmd") or "").strip()
    env_part = f"conda activate {item['condaEnv']} && " if item.get("condaEnv") else ""
    return f"{manual} && {env_part}{item['command']}"


def run_command(cid: str) -> dict:
    item = next((it for it in _load() if it["id"] == cid), None)
    if not item:
        return {"ok": False, "error": "命令不存在"}

    info = detect_conda() if item["type"] == "conda" else {}
    if item["type"] == "conda" and not info.get("found"):
        return {
            "ok": False,
            "error": "未探测到 conda，请在 config/default.yaml 中手填 manual_cmd",
        }

    if platform.system() != "Windows":
        argv = _build_argv(item, info)
        return {
            "ok": True,
            "executed": False,
            "argv": argv,
            "shell": None if argv is not None else _manual_conda_shell(item),
            "note": "非 Windows 平台仅返回组装结果，不实际打开终端",
        }

    mode = _terminal_mode()
    title = f"天工台 - {item['name']}"
    wt = _wt_path() if mode in ("auto", "tab") else None
    if mode == "tab" and not wt:
        return {"ok": False, "error": "未找到 Windows Terminal (wt.exe)，无法以选项卡打开"}

    argv = _build_argv(item, info)
    if argv is not None:
        if wt:
            subprocess.Popen([wt, "new-tab", "--title", title] + argv)
        else:
            subprocess.Popen(argv, creationflags=CREATE_NEW_CONSOLE)
    else:
        shell_cmd = _manual_conda_shell(item)
        if wt:
            subprocess.Popen(f'"{wt}" new-tab --title "{title}" {shell_cmd}', shell=True)
        else:
            subprocess.Popen(shell_cmd, shell=True, creationflags=CREATE_NEW_CONSOLE)
    return {"ok": True, "executed": True, "mode": "tab" if wt else "window"}