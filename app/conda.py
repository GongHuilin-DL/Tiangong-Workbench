import os
from pathlib import Path

from .config import settings


def _expand(raw: str) -> Path:
    return Path(os.path.expandvars(raw))


def _build_commands(root: Path) -> dict:
    cmd = f'%windir%\\System32\\cmd.exe "/K" "{root}\\Scripts\\activate.bat" "{root}"'
    powershell = (
        "%windir%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe "
        f"-ExecutionPolicy ByPass -NoExit -Command "
        f"\"& '{root}\\shell\\condabin\\conda-hook.ps1' ; conda activate '{root}'\""
    )
    return {"cmd": cmd, "powershell": powershell}


def detect_conda() -> dict:
    conf = settings.raw.get("conda", {})
    manual_cmd = str(conf.get("manual_cmd") or "").strip()
    manual_powershell = str(conf.get("manual_powershell") or "").strip()
    if manual_cmd or manual_powershell:
        return {
            "found": True,
            "source": "manual",
            "root": None,
            "cmd": manual_cmd,
            "powershell": manual_powershell,
        }
    if not conf.get("auto_detect", True):
        return {"found": False, "source": "disabled"}
    for raw_root in conf.get("detect_roots", []):
        root = _expand(raw_root)
        if (root / "Scripts" / "activate.bat").exists() and (
            root / "shell" / "condabin" / "conda-hook.ps1"
        ).exists():
            return {
                "found": True,
                "source": "auto",
                "root": str(root),
                **_build_commands(root),
            }
    return {"found": False, "source": "auto"}