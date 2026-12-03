"""Check the P06-FE asset inventory against production sources and Storybook."""

from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "docs/progress/p06-fe-01/frontend-asset-manifest.json"
UI_DIR = ROOT / "apps/frontend/src/components/ui"
FEATURES_DIR = ROOT / "apps/frontend/src/features"
ASSET_GROUPS = (
    "components",
    "pages",
    "layouts",
    "motions",
    "visualizations",
    "interactionPatterns",
    "designTokens",
    "guidelines",
)
COUNT_KEYS = {
    "pages": "pageExamples",
    "layouts": "layoutAssets",
    "motions": "motionAssets",
    "visualizations": "visualizationAssets",
    "interactionPatterns": "interactionPatterns",
    "designTokens": "designTokenGroups",
    "guidelines": "guidelines",
}
IMPORT_PATTERN = re.compile(r"\bfrom\s+['\"]([^'\"]+)['\"]")


def run() -> list[str]:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    errors: list[str] = []
    seen_ids: set[str] = set()
    components = manifest["components"]

    for group in ASSET_GROUPS:
        entries = manifest[group]
        for entry in entries:
            asset_id = entry.get("assetId")
            if not isinstance(asset_id, str) or not asset_id:
                errors.append(f"{group}: missing assetId")
                continue
            if asset_id in seen_ids:
                errors.append(f"{asset_id}: duplicate assetId")
            seen_ids.add(asset_id)
            if entry.get("status") != "implemented":
                errors.append(f"{asset_id}: current inventory requires implemented status")
            source = entry.get("sourcePath")
            if not isinstance(source, str) or not source:
                errors.append(f"{asset_id}: missing sourcePath")
                continue
            path = (ROOT / source).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                errors.append(f"{asset_id}: sourcePath does not exist: {source}")
                continue
            if asset_id.startswith("component.feature."):
                name = entry.get("name", "")
                declaration = rf"\b(?:function|const)\s+{re.escape(name)}\b"
                if not re.search(declaration, path.read_text(encoding="utf-8")):
                    errors.append(f"{asset_id}: component declaration {name} missing from {source}")

    counts = manifest["counts"]
    for group, count_key in COUNT_KEYS.items():
        if counts.get(count_key) != len(manifest[group]):
            errors.append(f"counts.{count_key}: expected {len(manifest[group])}")
    for kind, count_key in (
        ("component.shared.", "sharedComponentFamilies"),
        ("component.feature.", "featureComponents"),
    ):
        count = sum(entry["assetId"].startswith(kind) for entry in components)
        if counts.get(count_key) != count:
            errors.append(f"counts.{count_key}: expected {count}")

    # Shared inventory is a file/family inventory: every production UI TSX file
    # has exactly one entry, while Story files are examples, not component assets.
    shared_sources = [
        entry["sourcePath"]
        for entry in components
        if entry["assetId"].startswith("component.shared.")
    ]
    actual_shared_sources = {
        path.relative_to(ROOT).as_posix()
        for path in UI_DIR.glob("*.tsx")
        if not path.name.endswith(".stories.tsx")
    }
    if set(shared_sources) != actual_shared_sources:
        errors.append(
            "shared component inventory differs from production UI files: "
            f"missing={sorted(actual_shared_sources - set(shared_sources))}, "
            f"extra={sorted(set(shared_sources) - actual_shared_sources)}"
        )
    for source, count in Counter(shared_sources).items():
        if count != 1:
            errors.append(f"{source}: {count} shared asset entries, expected one")

    for entry in components:
        asset_id = entry["assetId"]
        coverage = entry.get("testCoverage")
        if not isinstance(coverage, dict):
            errors.append(f"{asset_id}: missing testCoverage")
            continue
        for story_path in coverage.get("storybook", []):
            story = (ROOT / story_path).resolve()
            if not story.is_relative_to(ROOT) or not story.is_file() or not story.name.endswith(".stories.tsx"):
                errors.append(f"{asset_id}: invalid Story path: {story_path}")
                continue
            imports = IMPORT_PATTERN.findall(story.read_text(encoding="utf-8"))
            imported_sources = {
                (story.parent / f"{specifier}.tsx").resolve()
                for specifier in imports
                if specifier.startswith(".")
            }
            if (ROOT / entry["sourcePath"]).resolve() not in imported_sources:
                errors.append(f"{asset_id}: Story does not import its production source: {story_path}")
        for field in ("directUnit", "storybookBrowser", "e2e", "visualBaseline"):
            for test_path in coverage.get(field, []):
                # P06-FE-01 annotates indirect page coverage in parentheses.
                path = test_path.split(" (", 1)[0]
                if not (ROOT / path).is_file():
                    errors.append(f"{asset_id}: invalid {field} path: {test_path}")

    # Asset examples may depend on production code; production UI and other
    # features must not depend on the asset portal's feature implementation.
    for path in UI_DIR.glob("*.tsx"):
        if path.name.endswith(".stories.tsx"):
            continue
        if re.search(r"(?:@/features/|/features/)", path.read_text(encoding="utf-8")):
            errors.append(f"{path.relative_to(ROOT)}: shared UI imports a feature")
    for path in FEATURES_DIR.rglob("*"):
        if path.suffix not in {".ts", ".tsx"}:
            continue
        if "frontend-assets" in path.parts or path.name.endswith(".stories.tsx"):
            continue
        content = path.read_text(encoding="utf-8")
        if re.search(r"(?:@/features/frontend-assets|\.\./frontend-assets)(?:/|['\"])", content):
            errors.append(f"{path.relative_to(ROOT)}: feature imports the asset portal")

    return errors


if __name__ == "__main__":
    problems = run()
    if problems:
        for problem in problems:
            print(f"ERROR: {problem}")
        raise SystemExit(1)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    count = sum(len(manifest[group]) for group in ASSET_GROUPS)
    print(f"Frontend asset manifest OK ({count} registered asset IDs)")
