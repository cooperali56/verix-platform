"""Validate the Frontend 2.0 component registry and token discipline."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "docs" / "design" / "frontend-v2-components.json"
DESIGN_SYSTEM = ROOT / "apps" / "frontend" / "src" / "design-system"
LAYOUTS = ROOT / "apps" / "frontend" / "src" / "layouts"
PUBLIC_SOURCES = [DESIGN_SYSTEM / "theme.tsx", DESIGN_SYSTEM / "theme-toggle.tsx"]
PUBLIC_SOURCES.extend((DESIGN_SYSTEM / "components").glob("*.tsx"))
REQUIRED_KEYS = (
    "id",
    "name",
    "exportName",
    "kind",
    "sourcePath",
    "status",
    "variants",
    "states",
    "tests",
    "usage",
)
KINDS = {"foundation", "control", "feedback", "layout", "data"}
LAYOUT_KEYS = (
    "id",
    "name",
    "exportName",
    "sourcePath",
    "status",
    "variants",
    "states",
    "tests",
    "usage",
)
HEX_COLOR = re.compile(r"#[0-9a-fA-F]{3,8}\b")


def relative(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def run() -> list[str]:
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    errors: list[str] = []
    seen: set[str] = set()
    registered: set[str] = set()

    components = data.get("components")
    if not isinstance(components, list) or not components:
        return ["components must be a non-empty list"]

    for entry in components:
        asset_id = entry.get("id")
        if not isinstance(asset_id, str) or not asset_id:
            errors.append("component entry is missing id")
            continue
        if asset_id in seen:
            errors.append(f"{asset_id}: duplicate id")
        seen.add(asset_id)

        for key in REQUIRED_KEYS:
            if key not in entry:
                errors.append(f"{asset_id}: missing {key}")
        if any(key not in entry for key in REQUIRED_KEYS):
            continue

        if entry["status"] != "implemented":
            errors.append(f"{asset_id}: status must be implemented")
        if entry["kind"] not in KINDS:
            errors.append(f"{asset_id}: unknown kind {entry['kind']}")
        for key in ("variants", "states", "tests"):
            value = entry[key]
            if (
                not isinstance(value, list)
                or not value
                or not all(isinstance(item, str) and item for item in value)
            ):
                errors.append(f"{asset_id}: {key} must be a non-empty string list")
        if not isinstance(entry["usage"], str) or not entry["usage"].strip():
            errors.append(f"{asset_id}: usage must be a non-empty string")

        source = (ROOT / entry["sourcePath"]).resolve()
        if not source.is_relative_to(ROOT) or not source.is_file():
            errors.append(f"{asset_id}: invalid sourcePath {entry['sourcePath']}")
            continue
        registered.add(relative(source))
        source_text = source.read_text(encoding="utf-8")
        declaration = rf"\bexport\s+(?:function|const|class)\s+{re.escape(entry['exportName'])}\b"
        if not re.search(declaration, source_text):
            errors.append(
                f"{asset_id}: export {entry['exportName']} not found in {entry['sourcePath']}"
            )

        for test_path in entry["tests"]:
            path = (ROOT / test_path).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                errors.append(f"{asset_id}: invalid test path {test_path}")

    layouts = data.get("layouts", [])
    if not isinstance(layouts, list):
        errors.append("layouts must be a list")
        layouts = []
    for entry in layouts:
        asset_id = entry.get("id")
        if not isinstance(asset_id, str) or not asset_id:
            errors.append("layout entry is missing id")
            continue
        if asset_id in seen:
            errors.append(f"{asset_id}: duplicate id")
        seen.add(asset_id)
        for key in LAYOUT_KEYS:
            if key not in entry:
                errors.append(f"{asset_id}: missing {key}")
        if any(key not in entry for key in LAYOUT_KEYS):
            continue
        if entry["status"] != "implemented":
            errors.append(f"{asset_id}: status must be implemented")
        for key in ("variants", "states", "tests"):
            value = entry[key]
            if (
                not isinstance(value, list)
                or not value
                or not all(isinstance(item, str) and item for item in value)
            ):
                errors.append(f"{asset_id}: {key} must be a non-empty string list")
        if not isinstance(entry["usage"], str) or not entry["usage"].strip():
            errors.append(f"{asset_id}: usage must be a non-empty string")
        source = (ROOT / entry["sourcePath"]).resolve()
        if not source.is_relative_to(ROOT) or not source.is_file():
            errors.append(f"{asset_id}: invalid sourcePath {entry['sourcePath']}")
            continue
        declaration = rf"\bexport\s+(?:function|const|class)\s+{re.escape(entry['exportName'])}\b"
        if not re.search(declaration, source.read_text(encoding="utf-8")):
            errors.append(f"{asset_id}: export {entry['exportName']} not found")
        for test_path in entry["tests"]:
            path = (ROOT / test_path).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                errors.append(f"{asset_id}: invalid test path {test_path}")

    expected = {relative(path) for path in PUBLIC_SOURCES}
    missing = expected - registered
    extra = registered - expected
    if missing:
        errors.append(f"unregistered design-system sources: {sorted(missing)}")
    if extra:
        errors.append(f"registry points outside public design-system sources: {sorted(extra)}")

    for root in (DESIGN_SYSTEM, LAYOUTS):
        for path in root.rglob("*"):
            if path.suffix not in {".ts", ".tsx", ".css"} or path.name == "tokens.css":
                continue
            text = path.read_text(encoding="utf-8")
            match = HEX_COLOR.search(text)
            if match:
                errors.append(
                    f"{relative(path)}: hardcoded color {match.group(0)}; use a semantic token"
                )

    return errors


if __name__ == "__main__":
    problems = run()
    if problems:
        for problem in problems:
            print(f"ERROR: {problem}")
        raise SystemExit(1)
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    print(
        "Frontend 2.0 component registry OK "
        f"({len(data['components'])} components, {len(data.get('layouts', []))} layouts)"
    )
