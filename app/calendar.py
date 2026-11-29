import datetime
from functools import lru_cache

import cnlunar

SOLAR_FESTIVALS = {
    (1, 1): "元旦", (2, 14): "情人节", (3, 8): "妇女节", (3, 12): "植树节",
    (4, 1): "愚人节", (5, 1): "劳动节", (5, 4): "青年节", (5, 12): "护士节",
    (6, 1): "儿童节", (7, 1): "建党节", (8, 1): "建军节", (9, 10): "教师节",
    (10, 24): "程序员节", (12, 24): "平安夜", (12, 25): "圣诞节",
}

LUNAR_FESTIVALS = {
    (1, 1): "春节", (1, 15): "元宵节", (2, 2): "龙抬头", (3, 3): "上巳节",
    (5, 5): "端午节", (7, 7): "七夕节", (7, 15): "中元节", (8, 15): "中秋节",
    (9, 9): "重阳节", (10, 1): "寒衣节", (10, 15): "下元节", (12, 8): "腊八节",
}


def _lunar(d: datetime.date) -> cnlunar.Lunar:
    return cnlunar.Lunar(datetime.datetime(d.year, d.month, d.day), godType="8char")


def _month_name(a: cnlunar.Lunar) -> str:
    s = a.lunarMonthCn or ""
    return s[:-1] if s and s[-1] in "大小" else s


def day_info(d: datetime.date, next_lunar: cnlunar.Lunar) -> dict:
    a = _lunar(d)
    legal = (a.get_legalHolidays() or "").strip()
    term = a.get_todaySolarTerms()
    term = term if term and term != "无" else None
    lunar_fest = LUNAR_FESTIVALS.get((a.lunarMonth, a.lunarDay))
    solar_fest = SOLAR_FESTIVALS.get((d.month, d.day))
    chuxi = None
    if next_lunar.lunarMonth == 1 and next_lunar.lunarDay == 1:
        chuxi = "除夕"
    lunar_text = _month_name(a) if a.lunarDay == 1 else a.lunarDayCn
    label = legal or chuxi or lunar_fest or term or solar_fest or lunar_text
    return {
        "date": d.isoformat(),
        "day": d.day,
        "week": d.weekday(),
        "isWeekend": d.weekday() >= 5,
        "lunar": lunar_text,
        "label": label,
        "legal": bool(legal),
        "festival": bool(legal or chuxi or lunar_fest or solar_fest),
        "term": term,
    }


@lru_cache(maxsize=128)
def month_data(year: int, month: int) -> dict:
    first = datetime.date(year, month, 1)
    start = first - datetime.timedelta(days=(first.weekday() + 1) % 7)
    lunars = [_lunar(start + datetime.timedelta(days=i)) for i in range(43)]
    days = []
    for i in range(42):
        d = start + datetime.timedelta(days=i)
        info = day_info(d, next_lunar=lunars[i + 1])
        info["inMonth"] = d.month == month
        days.append(info)
    mid = lunars[14]
    return {
        "ok": True,
        "year": year,
        "month": month,
        "title": f"{year}年{month}月",
        "lunarTitle": f"农历{mid.lunarYearCn}年 · {_month_name(mid)} · 生肖{mid.chineseYearZodiac}",
        "days": days,
    }