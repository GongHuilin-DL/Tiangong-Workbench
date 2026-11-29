import re

CONTINUATIONS = {"cmd": "^", "powershell": "`", "linux": "\\"}

VALID_ACTIONS = (
    "merge_one_line",
    "strip_edges",
    "strip_all_spaces",
    "remove_substring",
    "to_multiline",
)


def merge_one_line(text: str) -> str:
    t = text.replace("\r\n", "\n").replace("\r", "\n")
    t = re.sub(r"[ \t]*[\\^`][ \t]*\n", "\n", t)
    t = re.sub(r"\n+", " ", t)
    t = re.sub(r"[ \t]+", " ", t)
    return t.strip()


def strip_edges(text: str) -> str:
    return text.strip()


def strip_all_spaces(text: str) -> str:
    return re.sub(r"[ \t]+", "", text)


def remove_substring(text: str, target: str, case_sensitive: bool):
    if not target:
        return None, "请输入要删除的字符串"
    if case_sensitive:
        return text.replace(target, ""), None
    return re.sub(re.escape(target), "", text, flags=re.IGNORECASE), None


def to_multiline(text: str, target: str):
    sym = CONTINUATIONS.get(target)
    if not sym:
        return None, "目标格式必须是 cmd / powershell / linux"
    t = text.replace("\r\n", "\n").replace("\r", "\n")
    # 输入本身是续行符断行的多行：保持断行位置，仅替换续行符（cmd ^ <-> PS ` <-> Linux \）
    if re.search(r"[ \t]*[\\^`][ \t]*\n", t):
        result = re.sub(r"[ \t]*[\\^`][ \t]*\n", " " + sym + "\n", t)
        lines = [line.rstrip() for line in result.split("\n")]
        return "\n".join(lines), None
    # 否则：合并成一行，按逻辑操作符断行
    one = merge_one_line(text)
    if not one:
        return "", None
    parts = re.split(r"(&&|\|\||;)", one)
    lines = []
    cur = parts[0].strip()
    i = 1
    while i < len(parts):
        op = parts[i]
        nxt = parts[i + 1].strip() if i + 1 < len(parts) else ""
        lines.append((cur + " " + op).strip())
        cur = nxt
        i += 2
    if cur:
        lines.append(cur)
    if len(lines) <= 1:
        return one, "未发现 && / || / ; 操作符，保持单行"
    body = "\n".join(line + " " + sym for line in lines[:-1])
    return body + "\n" + lines[-1], None


def process_text(text: str, action: str, body: dict):
    if action not in VALID_ACTIONS:
        return None, f"不支持的操作：{action}"
    if action == "merge_one_line":
        return merge_one_line(text), None
    if action == "strip_edges":
        return strip_edges(text), None
    if action == "strip_all_spaces":
        return strip_all_spaces(text), None
    if action == "remove_substring":
        return remove_substring(
            text,
            str(body.get("substring") or ""),
            bool(body.get("caseSensitive", False)),
        )
    return to_multiline(text, str(body.get("target") or ""))