import platform
import time

from fastapi import APIRouter

from ..config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
def health():
    return {
        "status": "ok",
        "app": f"{settings.app_name} {settings.app_name_en}",
        "version": settings.version,
        "python": platform.python_version(),
        "os": platform.system(),
        "time": time.strftime("%Y-%m-%d %H:%M:%S"),
    }