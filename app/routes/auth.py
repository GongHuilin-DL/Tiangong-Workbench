from fastapi import APIRouter, Request

from .. import auth

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/status")
def status(request: Request):
    host = request.client.host if request.client else ""
    result = auth.status(host)
    header = request.headers.get("Authorization", "")
    token = header[7:] if header.startswith("Bearer ") else ""
    result["loggedIn"] = auth.check_token(token)
    return result


@router.post("/init")
def init(body: dict):
    return auth.create_admin(
        str(body.get("username") or ""),
        str(body.get("password") or ""),
    )


@router.post("/login")
def login(body: dict):
    return auth.login(
        str(body.get("username") or ""),
        str(body.get("password") or ""),
    )


@router.post("/logout")
def logout(body: dict):
    return auth.logout(str(body.get("token") or ""))