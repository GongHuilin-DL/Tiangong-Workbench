"""语言规格注册表与注释剥离器。

扩展新语言：在 LANGUAGES 注册表中加一行 LanguageSpec 即可。
"""


class LanguageSpec:
    def __init__(
        self,
        name: str,
        line_comments=(),
        block_pairs=(),
        string_delimiters=('"', "'"),
        escape_char="\\",
    ):
        self.name = name
        self.line_comments = tuple(line_comments)
        self.block_pairs = tuple(block_pairs)
        self.string_delimiters = tuple(string_delimiters)
        self.escape_char = escape_char


LANGUAGES = {
    "plaintext": None,
    "c": LanguageSpec("C", line_comments=["//"], block_pairs=[("/*", "*/")]),
    "cpp": LanguageSpec("C++", line_comments=["//"], block_pairs=[("/*", "*/")]),
    "csharp": LanguageSpec("C#", line_comments=["//"], block_pairs=[("/*", "*/")]),
    "java": LanguageSpec("Java", line_comments=["//"], block_pairs=[("/*", "*/")]),
    "python": LanguageSpec("Python", line_comments=["#"], string_delimiters=('"', "'")),
    "javascript": LanguageSpec("JavaScript", line_comments=["//"], block_pairs=[("/*", "*/")]),
    "json": None,
}

DIFF_LANGUAGES = ("plaintext", "c", "cpp", "csharp", "java", "python", "javascript", "json")
FORMAT_LANGUAGES = ("json", "python", "c", "cpp", "csharp", "java", "javascript")


def strip_comments(text: str, spec: LanguageSpec) -> str:
    """剥离注释，保留换行符（行数与原文一致，diff 行号才能对齐）。

    状态机：code / line_comment / block_comment / string。
    字符串内的注释符号不剥离；注释内的引号不影响状态。
    """
    if spec is None:
        return text
    out = []
    i, n = 0, len(text)
    state = "code"
    block_end = ""
    str_delim = ""
    while i < n:
        ch = text[i]
        if state == "code":
            matched = False
            for lc in spec.line_comments:
                if text.startswith(lc, i):
                    state = "line_comment"
                    i += len(lc)
                    matched = True
                    break
            if matched:
                continue
            for bs, be in spec.block_pairs:
                if text.startswith(bs, i):
                    state = "block_comment"
                    block_end = be
                    i += len(bs)
                    matched = True
                    break
            if matched:
                continue
            if ch in spec.string_delimiters:
                state = "string"
                str_delim = ch
                out.append(ch)
                i += 1
                continue
            out.append(ch)
            i += 1
        elif state == "line_comment":
            if ch == "\n":
                state = "code"
                out.append(ch)
            i += 1
        elif state == "block_comment":
            if text.startswith(block_end, i):
                state = "code"
                i += len(block_end)
            else:
                if ch == "\n":
                    out.append(ch)
                i += 1
        else:  # string
            out.append(ch)
            if ch == spec.escape_char and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if ch == str_delim:
                state = "code"
            i += 1
    return "".join(out)