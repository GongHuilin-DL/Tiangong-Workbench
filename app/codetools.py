import difflib
import json as jsonlib

from .lang_support import DIFF_LANGUAGES, FORMAT_LANGUAGES, LANGUAGES, strip_comments


def _normalize(text: str) -> list:
    return text.replace("\r\n", "\n").replace("\r", "\n").split("\n")


def diff_texts(left: str, right: str, language: str, ignore_comments: bool, ignore_whitespace: bool):
    if language not in DIFF_LANGUAGES:
        return None, "不支持的语言"
    spec = LANGUAGES.get(language)
    if ignore_comments and spec is not None:
        left = strip_comments(left, spec)
        right = strip_comments(right, spec)
    l_lines = _normalize(left)
    r_lines = _normalize(right)
    l_cmp = [l.rstrip() for l in l_lines] if ignore_whitespace else l_lines
    r_cmp = [r.rstrip() for r in r_lines] if ignore_whitespace else r_lines

    sm = difflib.SequenceMatcher(None, l_cmp, r_cmp, autojunk=False)
    rows = []
    stats = {"added": 0, "removed": 0, "unchanged": 0}
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                rows.append({
                    "type": "equal",
                    "leftNo": i1 + k + 1,
                    "rightNo": j1 + k + 1,
                    "text": l_lines[i1 + k],
                })
            stats["unchanged"] += i2 - i1
        elif tag in ("delete", "replace"):
            for k in range(i1, i2):
                rows.append({
                    "type": "del",
                    "leftNo": k + 1,
                    "rightNo": None,
                    "text": l_lines[k],
                })
            stats["removed"] += i2 - i1
        if tag in ("insert", "replace"):
            for k in range(j1, j2):
                rows.append({
                    "type": "add",
                    "leftNo": None,
                    "rightNo": k + 1,
                    "text": r_lines[k],
                })
            stats["added"] += j2 - j1
    return {"stats": stats, "rows": rows}, None


def _split_braces(text: str) -> str:
    """在 code 区域的 { 后、} 前插入换行（字符串内的括号不动）。"""
    out = []
    i, n = 0, len(text)
    in_str = False
    delim = ""
    while i < n:
        ch = text[i]
        if in_str:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if ch == delim:
                in_str = False
            i += 1
        else:
            if ch in ('"', "'"):
                in_str = True
                delim = ch
                out.append(ch)
                i += 1
            elif ch == "{":
                out.append("{\n")
                i += 1
            elif ch == "}":
                out.append("\n}\n")
                i += 1
            else:
                out.append(ch)
                i += 1
    return "".join(out)


def format_c_like(text: str, indent: str = "    ") -> str:
    """C 系语言格式化：{ } 拆行（字符串内除外）+ 按花括号深度缩进。"""
    t = _split_braces(text.replace("\r\n", "\n").replace("\r", "\n"))
    out = []
    depth = 0
    for line in t.split("\n"):
        s = line.strip()
        if not s:
            continue
        if s.startswith("}"):
            depth = max(0, depth - 1)
            out.append(indent * depth + s)
            rest = s[1:]
            depth = max(0, depth + rest.count("{") - rest.count("}"))
        else:
            out.append(indent * depth + s)
            depth = max(0, depth + s.count("{") - s.count("}"))
    return "\n".join(out)


def format_code(text: str, language: str):
    if language not in FORMAT_LANGUAGES:
        return None, "不支持的语言"
    if language == "json":
        try:
            obj = jsonlib.loads(text)
        except Exception as e:
            return None, f"JSON 解析失败：{e}"
        return jsonlib.dumps(obj, indent=2, ensure_ascii=False), None
    if language == "python":
        try:
            import black

            return black.format_str(text, mode=black.Mode()), None
        except ImportError:
            return None, "未安装 black 库，请重新运行 run.bat 安装依赖"
        except Exception as e:
            return None, f"Python 格式化失败：{e}"
    return format_c_like(text), None