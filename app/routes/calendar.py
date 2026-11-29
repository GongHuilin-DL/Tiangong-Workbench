from fastapi import APIRouter

from ..calendar import month_data

router = APIRouter(prefix="/calendar", tags=["calendar"])


@router.get("/month")
def calendar_month(year: int, month: int):
    if not (1900 <= year <= 2100):
        return {"ok": False, "error": "年份应在 1900-2100 之间"}
    if not (1 <= month <= 12):
        return {"ok": False, "error": "月份应在 1-12 之间"}
    return month_data(year, month)