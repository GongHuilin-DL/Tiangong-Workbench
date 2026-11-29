import hashlib
import json
import random

import httpx

from .config import settings

CONF_FILE = settings.data_dir / "translate.json"

DEFAULT_CONF = {
    "provider": "mymemory",
    "baidu": {"appid": "", "key": ""},
    "deepl": {"key": ""},
}

LANG_NAMES = {
    "auto": "自动检测", "zh": "中文", "en": "英语", "ja": "日语",
    "ko": "韩语", "fr": "法语", "de": "德语", "ru": "俄语", "es": "西班牙语",
}

BAIDU_MAP = {
    "auto": "auto", "zh": "zh", "en": "en", "ja": "jp", "ko": "kor",
    "fr": "fra", "de": "de", "ru": "ru", "es": "spa",
}
MYMEMORY_MAP = {
    "auto": "en", "zh": "zh-CN", "en": "en", "ja": "ja",
    "ko": "ko", "fr": "fr", "de": "de", "ru": "ru", "es": "es",
}
DEEPL_MAP = {
    "auto": None, "zh": "ZH", "en": "EN", "ja": "JA", "ko": "KO",
    "fr": "FR", "de": "DE", "ru": "RU", "es": "ES",
}

PROVIDERS = {
    "mymemory": {"display": "MyMemory（免费，无需 Key）", "keys": []},
    "baidu": {"display": "百度翻译（需 APP ID + 密钥）", "keys": ["appid", "key"]},
    "deepl": {"display": "DeepL Free（需 Key）", "keys": ["key"]},
}


def load_conf() -> dict:
    if not CONF_FILE.exists():
        return dict(DEFAULT_CONF)
    with open(CONF_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    conf = dict(DEFAULT_CONF)
    for k in DEFAULT_CONF:
        if k in data:
            conf[k] = data[k]
    return conf


def save_conf(conf: dict) -> dict:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    clean = dict(DEFAULT_CONF)
    for k in DEFAULT_CONF:
        if k in conf:
            clean[k] = conf[k]
    CONF_FILE.write_text(
        json.dumps(clean, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return clean


async def _via_mymemory(client, text, src, dst, conf):
    r = await client.get(
        "https://api.mymemory.translated.net/get",
        params={"q": text[:500], "langpair": f"{src}|{dst}"},
    )
    r.raise_for_status()
    data = r.json()
    result = (data.get("responseData") or {}).get("translatedText") or ""
    if not result:
        return None, "翻译失败：服务未返回结果"
    return result, None


async def _via_baidu(client, text, src, dst, conf):
    b = conf.get("baidu") or {}
    appid = (b.get("appid") or "").strip()
    key = (b.get("key") or "").strip()
    if not appid or not key:
        return None, "百度翻译需要先在「API 设置」中配置 APP ID 和密钥"
    salt = str(random.randint(32768, 65536))
    sign = hashlib.md5((appid + text + salt + key).encode("utf-8")).hexdigest()
    r = await client.get(
        "https://fanyi-api.baidu.com/api/trans/vip/translate",
        params={
            "q": text, "from": src, "to": dst,
            "appid": appid, "salt": salt, "sign": sign,
        },
    )
    r.raise_for_status()
    data = r.json()
    if "error_code" in data:
        return None, f"百度翻译错误 {data['error_code']}：{data.get('error_msg', '')}"
    lines = [x.get("dst", "") for x in data.get("trans_result") or []]
    return "\n".join(lines), None


async def _via_deepl(client, text, src, dst, conf):
    d = conf.get("deepl") or {}
    key = (d.get("key") or "").strip()
    if not key:
        return None, "DeepL 需要先在「API 设置」中配置 Key"
    body = {"text": [text], "target_lang": dst}
    if src:
        body["source_lang"] = src
    r = await client.post(
        "https://api-free.deepl.com/v2/translate",
        json=body,
        headers={"Authorization": f"DeepL-KEY {key}"},
    )
    r.raise_for_status()
    data = r.json()
    trans = ((data.get("translations") or [{}])[0].get("text")) or ""
    if not trans:
        return None, "翻译失败：服务未返回结果"
    return trans, None


_ENGINES = {"mymemory": _via_mymemory, "baidu": _via_baidu, "deepl": _via_deepl}
_LANG_MAPS = {"mymemory": MYMEMORY_MAP, "baidu": BAIDU_MAP, "deepl": DEEPL_MAP}


async def translate(text: str, from_lang: str, to_lang: str) -> dict:
    if not text.strip():
        return {"ok": False, "error": "请输入要翻译的内容"}
    if from_lang not in LANG_NAMES or to_lang not in LANG_NAMES:
        return {"ok": False, "error": "不支持的语言"}
    if from_lang == to_lang and from_lang != "auto":
        return {"ok": False, "error": "源语言与目标语言相同"}
    conf = load_conf()
    provider = conf.get("provider") or "mymemory"
    if provider not in _ENGINES:
        return {"ok": False, "error": f"不支持的提供商：{provider}"}
    lang_map = _LANG_MAPS[provider]
    src = lang_map.get(from_lang)
    dst = lang_map.get(to_lang)
    if not dst:
        return {"ok": False, "error": "该提供商不支持此目标语言"}
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
            result, err = await _ENGINES[provider](client, text, src, dst, conf)
        if result is None:
            return {"ok": False, "error": err}
        return {
            "ok": True,
            "provider": provider,
            "from": from_lang,
            "to": to_lang,
            "result": result,
        }
    except httpx.TimeoutException:
        return {"ok": False, "error": "翻译服务超时，请检查网络后重试"}
    except Exception as e:
        return {"ok": False, "error": f"翻译失败：{e}"}