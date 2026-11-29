import json
from typing import Optional

from fastapi import APIRouter, Query

from ..config import ROOT, settings
from ..weather import fetch_forecast, geo_search

router = APIRouter(prefix="/weather", tags=["weather"])

_cities_cache = None


def _cities():
    global _cities_cache
    if _cities_cache is None:
        with open(ROOT / "config" / "cities.json", "r", encoding="utf-8") as f:
            _cities_cache = json.load(f)["cities"]
    return _cities_cache


def _default_city_id() -> str:
    return settings.raw.get("weather", {}).get("default_city", "beijing")


@router.get("/cities")
def search_cities(keyword: str = "", limit: int = 30):
    kw = keyword.strip().lower()
    all_c = _cities()
    if kw:
        picked = [
            c
            for c in all_c
            if kw in c["name"].lower()
            or kw in c["id"].lower()
            or kw in c.get("province", "").lower()
        ]
    else:
        picked = all_c
    return {
        "ok": True,
        "defaultCityId": _default_city_id(),
        "total": len(all_c),
        "cities": picked[: max(1, min(limit, 100))],
    }


@router.get("/geo")
async def geo(name: str = Query(..., min_length=1, max_length=40)):
    return await geo_search(name.strip())


@router.get("/forecast")
async def forecast(
    city_id: str = "",
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    name: str = "",
    days: int = 7,
):
    days = max(1, min(16, days))
    if lat is None or lon is None:
        city = next((c for c in _cities() if c["id"] == city_id), None)
        if city is None:
            city = next((c for c in _cities() if c["id"] == _default_city_id()), None)
        if city is None:
            return {"ok": False, "error": "未找到城市"}
        lat, lon, name = city["lat"], city["lon"], city["name"]
    data, _state = await fetch_forecast(lat, lon, name, days)
    return data