from fastapi import APIRouter, Query

from ..commands import (
    VALID_TYPES,
    add_command,
    conda_envs,
    delete_commands,
    list_commands,
    run_command,
    update_command,
)

router = APIRouter(prefix="/commands", tags=["commands"])


def _validate(body: dict):
    t = body.get("type")
    name = (body.get("name") or "").strip()
    command = (body.get("command") or "").strip()
    if t not in VALID_TYPES:
        return "类型必须是 cmd / powershell / conda"
    if not name:
        return "名称不能为空"
    if not command:
        return "命令内容不能为空"
    return None


@router.get("")
def get_all():
    return {"ok": True, "commands": list_commands()}


@router.get("/conda-envs")
def get_envs():
    return conda_envs()


@router.post("")
def create(body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    item = add_command(
        body["type"],
        body["name"],
        body.get("description", ""),
        body["command"],
        body.get("condaEnv", ""),
    )
    return {"ok": True, "command": item}


@router.put("/{cid}")
def update(cid: str, body: dict):
    err = _validate(body)
    if err:
        return {"ok": False, "error": err}
    return update_command(
        cid,
        body["type"],
        body["name"],
        body.get("description", ""),
        body["command"],
        body.get("condaEnv", ""),
    )


@router.delete("")
def remove(ids: str = Query(default=""), all: bool = Query(default=False)):
    if not all and not ids:
        return {"ok": False, "error": "请指定要删除的命令"}
    return delete_commands([i for i in ids.split(",") if i], all)


@router.post("/{cid}/run")
def run(cid: str):
    return run_command(cid)