import time
from typing import Optional

import httpx

from .config import settings

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
GEO_URL = "https://geocoding-api.open-meteo.com/v1/search"

WMO_MAP = {
    0: ("晴", "sun"),
    1: ("多云间晴", "sun-cloud"),
    2: ("多云", "sun-cloud"),
    3: ("阴", "cloud"),
    45: ("雾", "fog"),
    48: ("雾凇", "fog"),
    51: ("小毛毛雨", "drizzle"),
    53: ("毛毛雨", "drizzle"),
    55: ("浓毛毛雨", "drizzle"),
    56: ("冻毛毛雨", "drizzle"),
    57: ("冻毛毛雨", "drizzle"),
    61: ("小雨", "rain"),
    63: ("中雨", "rain"),
    65: ("大雨", "rain"),
    66: ("冻雨", "rain"),
    67: ("冻雨", "rain"),
    71: ("小雪", "snow"),
    73: ("中雪", "snow"),
    75: ("大雪", "snow"),
    77: ("霰", "snow"),
    80: ("小阵雨", "showers"),
    81: ("阵雨", "showers"),
    82: ("强阵雨", "showers"),
    85: ("小阵雪", "snow"),
    86: ("阵雪", "snow"),
    95: ("雷暴", "storm"),
    96: ("雷暴伴冰雹", "storm"),
    99: ("强雷暴伴冰雹", "storm"),
}

ICE_CODES = {56, 57, 66, 67}
WIND_KMH_THRESHOLD = 30.0
FROST_C_THRESHOLD = 0.0

_cache: dict = {}


def _wconf() -> dict:
    return settings.raw.get("weather", {})


def _desc_of(code: Optional[int]):
    return WMO_MAP.get(code, ("未知", "cloud"))


def _flags_of(code: Optional[int], wind_max, temp_min):
    flags = []
    if wind_max is not None and wind_max >= WIND_KMH_THRESHOLD:
        flags.append("wind")
    if temp_min is not None and temp_min <= FROST_C_THRESHOLD:
        flags.append("frost")
    if code in ICE_CODES:
        flags.append("ice")
    return flags


def _transform(raw: dict, name: str, lat: float, lon: float) -> dict:
    cur = raw.get("current") or {}
    d = raw.get("daily") or {}
    times = d.get("time") or []
    n = len(times)

    def g(key, i):
        arr = d.get(key) or []
        return arr[i] if i < len(arr) else None

    code = cur.get("weather_code")
    desc, icon = _desc_of(code)
    current = {
        "temp": cur.get("temperature_2m"),
        "feels": cur.get("apparent_temperature"),
        "humidity": cur.get("relative_humidity_2m"),
        "wind": cur.get("wind_speed_10m"),
        "code": code,
        "desc": desc,
        "icon": icon,
    }
    daily = []
    for i, date in enumerate(times):
        c = g("weather_code", i)
        ddesc, dicon = _desc_of(c)
        tmax = g("temperature_2m_max", i)
        tmin = g("temperature_2m_min", i)
        wmax = g("wind_speed_10m_max", i)
        daily.append(
            {
                "date": date,
                "code": c,
                "desc": ddesc,
                "icon": dicon,
                "tempMax": tmax,
                "tempMin": tmin,
                "rainProb": g("precipitation_probability_max", i),
                "windMax": wmax,
                "flags": _flags_of(c, wmax, tmin),
            }
        )
    return {
        "ok": True,
        "city": {"name": name, "lat": lat, "lon": lon},
        "current": current,
        "daily": daily,
        "source": _wconf().get("provider", "open-meteo"),
        "fetchedAt": time.strftime("%Y-%m-%d %H:%M"),
        "stale": False,
    }


async def fetch_forecast(lat: float, lon: float, name: str, days: int):
    conf = _wconf()
    timeout = httpx.Timeout(float(conf.get("timeout_seconds", 8)))
    retries = int(conf.get("retries", 2))
    cache_sec = float(conf.get("cache_minutes", 30)) * 60
    key = (round(lat, 2), round(lon, 2), days)
    now = time.time()
    hit = _cache.get(key)

    if hit and now - hit[0] < cache_sec:
        data = dict(hit[1])
        data["cached"] = True
        return data, "fresh"

    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
        "timezone": "auto",
        "forecast_days": days,
    }
    last_err = None
    for attempt in range(retries + 1):
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                r = await client.get(FORECAST_URL, params=params)
                r.raise_for_status()
                data = _transform(r.json(), name, lat, lon)
            _cache[key] = (now, data)
            return data, "fresh"
        except Exception as e:
            last_err = e

    if hit:
        data = dict(hit[1])
        data["stale"] = True
        return data, "stale"
    return {
        "ok": False,
        "error": "天气服务暂时不可用（网络超时或无网络连接），请检查网络后重试",
        "detail": str(last_err) if last_err else None,
    }, "error"


async def geo_search(name: str):
    timeout = httpx.Timeout(float(_wconf().get("timeout_seconds", 8)))
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            r = await client.get(
                GEO_URL,
                params={"name": name, "count": 10, "language": "zh", "format": "json"},
            )
            r.raise_for_status()
            results = r.json().get("results") or []
        cities = [
            {
                "name": x.get("name", ""),
                "detail": " ".join(
                    str(x.get(k) or "") for k in ("admin1", "country")
                ).strip(),
                "lat": x.get("latitude"),
                "lon": x.get("longitude"),
            }
            for x in results
        ]
        return {"ok": True, "cities": cities}
    except Exception as e:
        return {"ok": False, "error": f"在线搜索失败（网络不可用）：{e}"}