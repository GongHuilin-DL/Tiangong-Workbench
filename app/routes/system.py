from fastapi import APIRouter

from ..conda import detect_conda
from ..system_tools import list_tools, run_tool

router = APIRouter(tags=["system"])


@router.get("/system/conda")
def conda_info():
    return detect_conda()


@router.get("/system/tools")
def tools():
    return {"ok": True, "tools": list_tools()}


@router.post("/system/tools/{tid}/run")
def tool_run(tid: str):
    return run_tool(tid)