import sys
import threading
import webbrowser

import uvicorn
from fastapi import FastAPI
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from .auth import auth_middleware
from .config import settings
from .routes import auth as auth_routes, bookmarks, calendar, codetools, commands, health, mnotes, notes, paths, settings as settings_routes, snippets, system, texttools, translate, vault, weather

FAVICON_SVG = (
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>"
    "<rect width='100' height='100' rx='22' fill='#4f8cff'/>"
    "<text x='50' y='70' font-size='54' text-anchor='middle' "
    "fill='#ffffff' font-family='sans-serif' font-weight='bold'>工</text></svg>"
)


def create_app() -> FastAPI:
    settings.ensure_user_config()
    app = FastAPI(
        title=f"{settings.app_name} {settings.app_name_en}",
        version=settings.version,
    )
    app.middleware("http")(auth_middleware)
    app.include_router(auth_routes.router, prefix="/api")
    app.include_router(health.router, prefix="/api")
    app.include_router(settings_routes.router, prefix="/api")
    app.include_router(system.router, prefix="/api")
    app.include_router(weather.router, prefix="/api")
    app.include_router(calendar.router, prefix="/api")
    app.include_router(commands.router, prefix="/api")
    app.include_router(paths.router, prefix="/api")
    app.include_router(snippets.router, prefix="/api")
    app.include_router(notes.router, prefix="/api")
    app.include_router(bookmarks.router, prefix="/api")
    app.include_router(texttools.router, prefix="/api")
    app.include_router(codetools.router, prefix="/api")
    app.include_router(translate.router, prefix="/api")
    app.include_router(mnotes.router, prefix="/api")
    app.include_router(vault.router, prefix="/api")

    @app.get("/favicon.ico", include_in_schema=False)
    def favicon():
        return Response(content=FAVICON_SVG, media_type="image/svg+xml")

    app.mount(
        "/",
        StaticFiles(directory=str(settings.static_dir), html=True),
        name="static",
    )
    return app


app = create_app()


def _open_browser() -> None:
    host = "127.0.0.1" if settings.host in ("0.0.0.0", "::") else settings.host
    webbrowser.open(f"http://{host}:{settings.port}")


def _print_banner() -> None:
    host = "127.0.0.1" if settings.host in ("0.0.0.0", "::") else settings.host
    lines = [
        "=" * 60,
        f"  {settings.app_name} · {settings.app_name_en}  v{settings.version}",
        "  本地私有化全能工作台 · 所有数据保存在 data/ 目录，整目录可迁移",
        f"  服务地址: http://{host}:{settings.port}",
        "  提示: 关闭本窗口即停止服务",
        "=" * 60,
    ]
    for line in lines:
        try:
            print(line)
        except UnicodeEncodeError:
            enc = sys.stdout.encoding or "ascii"
            print(line.encode(enc, "replace").decode(enc))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(errors="replace")
        except Exception:
            pass
    _print_banner()
    if settings.open_browser_on_start:
        threading.Timer(1.5, _open_browser).start()
    uvicorn.run(app, host=settings.host, port=settings.port)