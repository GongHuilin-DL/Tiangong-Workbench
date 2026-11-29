import os
import platform
import subprocess
from pathlib import Path

BROWSER_PATHS = {
    "Microsoft Edge": [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ],
    "Google Chrome": [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe",
    ],
    "Mozilla Firefox": [
        r"C:\Program Files\Mozilla Firefox\firefox.exe",
        r"C:\Program Files (x86)\Mozilla Firefox\firefox.exe",
    ],
}


def detect_browsers() -> dict:
    if platform.system() != "Windows":
        return {
            "ok": True,
            "browsers": [],
            "note": "非 Windows 平台无法探测浏览器，将使用系统默认方式打开",
        }
    found = []
    for name, paths in BROWSER_PATHS.items():
        for p in paths:
            real = os.path.expandvars(p)
            if Path(real).exists():
                found.append({"name": name, "path": real})
                break
    return {"ok": True, "browsers": found}


def open_url(url: str, browser_path: str = "") -> dict:
    url = (url or "").strip()
    if not url:
        return {"ok": False, "error": "网址不能为空"}
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    if platform.system() != "Windows":
        return {
            "ok": True,
            "executed": False,
            "argv": [browser_path or "系统默认", url],
            "note": "非 Windows 平台仅返回组装结果，不实际打开",
        }
    if browser_path:
        if not Path(browser_path).exists():
            return {"ok": False, "error": f"浏览器路径不存在：{browser_path}"}
        subprocess.Popen([browser_path, url])
    else:
        os.startfile(url)
    return {"ok": True, "executed": True}