from fastapi import APIRouter, Query

from ..bookmarks import (
    add_category,
    add_site,
    delete_category,
    delete_sites,
    get_all,
    import_optional,
    rename_category,
    reorder_site,
    update_site,
)
from ..browsers import detect_browsers, open_url

router = APIRouter(prefix="/bookmarks", tags=["bookmarks"])


@router.get("")
def list_all():
    return get_all()


@router.get("/browsers")
def browsers():
    return detect_browsers()


@router.post("/open")
def open_site(body: dict):
    return open_url(body.get("url", ""), body.get("browser", ""))


@router.post("/categories")
def create_category(body: dict):
    return add_category(body.get("name", ""))


@router.put("/categories/{cid}")
def update_category(cid: str, body: dict):
    return rename_category(cid, body.get("name", ""))


@router.delete("/categories/{cid}")
def remove_category(cid: str):
    return delete_category(cid)


@router.post("/sites")
def create_site(body: dict):
    return add_site(
        body.get("categoryId", ""),
        body.get("name", ""),
        body.get("url", ""),
        body.get("desc", ""),
    )


@router.put("/sites/{sid}")
def update_site_route(sid: str, body: dict):
    return update_site(sid, body)


@router.delete("/sites")
def remove_sites(ids: str = Query(...)):
    return delete_sites(ids.split(","))


@router.post("/sites/{sid}/reorder")
def reorder(sid: str, body: dict):
    return reorder_site(sid, body.get("direction", ""))


@router.post("/import-optional")
def import_pkg():
    return import_optional()