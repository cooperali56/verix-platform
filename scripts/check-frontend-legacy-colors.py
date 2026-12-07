"""Reject Frontend 1.0 / pre-V2.1 palette values in runtime frontend sources."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "apps" / "frontend"
SEARCH_SUFFIXES = {".css", ".html", ".json", ".ts", ".tsx"}
SEARCH_ROOTS = [FRONTEND / "src", FRONTEND / "index.html"]
TEXT_TERMS = re.compile(r"鼠尾草|曜石黑|石墨|暖铜|\bsage\b|\bgraphite\b|\bcopper\b", re.IGNORECASE)
LEGACY_COLORS = {
    "#141816",
    "#191f1b",
    "#1d2420",
    "#28322b",
    "#344039",
    "#69776b",
    "#e8eee9",
    "#a6b0a9",
    "#a9bba6",
    "#171816",
    "#bac9b6",
    "#98aa95",
    "#f4f7f4",
    "#ebf0eb",
    "#ffffff",
    "#e2e9e2",
    "#d6ded6",
    "#78877b",
    "#26332a",
    "#5d6b60",
    "#49644b",
    "#3c543e",
    "#334836",
    "#83b68d",
    "#e08c8c",
    "#d6a46b",
    "#91acca",
    "#356c43",
    "#a63838",
    "#8a541d",
    "#365d85",
}
HEX = re.compile(r"#[0-9a-fA-F]{6}\b")


def iter_files() -> list[Path]:
    files: list[Path] = []
    for root in SEARCH_ROOTS:
        if root.is_file():
            files.append(root)
        else:
            files.extend(
                path
                for path in root.rglob("*")
                if path.is_file() and path.suffix in SEARCH_SUFFIXES
            )
    return files


def main() -> int:
    problems: list[str] = []
    for path in iter_files():
        if "api/generated" in path.as_posix():
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        relative = path.relative_to(ROOT)
        for color in sorted(set(HEX.findall(text))):
            if color.lower() in LEGACY_COLORS:
                problems.append(f"{relative}: legacy color {color}")
        for match in TEXT_TERMS.finditer(text):
            problems.append(f"{relative}: legacy palette term {match.group(0)!r}")
    if problems:
        print("\n".join(problems))
        print(f"Legacy palette findings: {len(problems)}")
        return 1
    print("Legacy palette scan OK (no pre-V2.1 values in runtime frontend sources)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
