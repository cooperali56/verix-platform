"""Verify WCAG contrast for VERIX Color System V2.1 tokens."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS = ROOT / "apps" / "frontend" / "src" / "design-system" / "styles" / "tokens.css"

DARK_BLOCK = re.compile(r":root,\s*:root\[data-theme='dark'\]\s*\{(?P<body>.*?)\n\}", re.DOTALL)
LIGHT_BLOCK = re.compile(r":root\[data-theme='light'\]\s*\{(?P<body>.*?)\n\}", re.DOTALL)
TOKEN = re.compile(r"(--vx-color-[a-z0-9-]+):\s*([^;]+);")
VAR = re.compile(r"var\(--vx-color-([a-z0-9-]+)\)")
HEX_VALUE = re.compile(r"#[0-9a-fA-F]{6}")

Pair = tuple[str, str, str, float]

# Token pairs that must remain readable for normal text, large text or UI boundaries.
PAIRS: list[Pair] = [
    ("text-primary / canvas", "text-primary", "bg-canvas", 4.5),
    ("text-primary / workspace", "text-primary", "surface-workspace", 4.5),
    ("text-primary / surface", "text-primary", "bg-surface", 4.5),
    ("text-secondary / canvas", "text-secondary", "bg-canvas", 4.5),
    ("text-secondary / workspace", "text-secondary", "surface-workspace", 4.5),
    ("text-secondary / surface", "text-secondary", "bg-surface", 4.5),
    ("text-primary / subtle", "text-primary", "surface-subtle", 4.5),
    ("text-secondary / subtle", "text-secondary", "surface-subtle", 4.5),
    ("text-primary / elevated", "text-primary", "surface-elevated", 4.5),
    ("text-secondary / elevated", "text-secondary", "surface-elevated", 4.5),
    ("on-feature / feature", "on-feature", "surface-feature", 4.5),
    ("on-feature-muted / feature", "on-feature-muted", "surface-feature", 4.5),
    ("accent-foreground / accent", "accent-foreground", "accent-default", 4.5),
    ("accent-foreground / accent-hover", "accent-foreground", "accent-hover", 4.5),
    ("accent-foreground / accent-active", "accent-foreground", "accent-active", 4.5),
    ("link / canvas", "link", "bg-canvas", 4.5),
    ("link / workspace", "link", "surface-workspace", 4.5),
    ("link / content", "link", "bg-surface", 4.5),
    ("link-hover / canvas", "link-hover", "bg-canvas", 4.5),
    ("accent-auxiliary / canvas", "accent-auxiliary", "bg-canvas", 4.5),
    ("on-brand / sidebar", "on-brand", "bg-sidebar", 4.5),
    ("on-brand / sidebar canvas", "on-brand", "sidebar-canvas", 4.5),
    ("on-brand-muted / sidebar canvas", "on-brand-muted", "sidebar-canvas", 4.5),
    ("accent / sidebar canvas", "accent-default", "sidebar-canvas", 4.5),
    ("accent / sidebar (brand headline)", "accent-default", "bg-sidebar", 4.5),
    ("accent / feature (home metric)", "accent-default", "surface-feature", 4.5),
    ("home hero ink / home hero base", "home-hero-ink", "home-hero-base", 4.5),
    ("home hero muted / home hero base", "home-hero-muted", "home-hero-base", 4.5),
    ("home accent / home hero base", "accent-default", "home-hero-base", 4.5),
    ("on-brand-muted / sidebar", "on-brand-muted", "bg-sidebar", 4.5),
    ("focus-ring / canvas", "focus-ring", "bg-canvas", 3.0),
    ("focus-ring / surface", "focus-ring", "bg-surface", 3.0),
    ("control border / canvas", "border-control", "bg-canvas", 3.0),
    ("control border / surface", "border-control", "bg-surface", 3.0),
    ("accent-border / canvas", "accent-border", "bg-canvas", 3.0),
    ("auth hero ink / auth hero base", "auth-hero-ink", "auth-hero-base", 4.5),
    ("auth hero muted / auth hero base", "auth-hero-muted", "auth-hero-base", 4.5),
    ("auth accent / auth hero base", "accent-default", "auth-hero-base", 4.5),
    ("auth panel text / auth panel", "text-primary", "auth-panel", 4.5),
    ("auth panel secondary / auth panel", "text-secondary", "auth-panel", 4.5),
    ("auth panel link / auth panel", "link", "auth-panel", 4.5),
]

STATUS = ("success", "failure", "warning", "info", "running", "neutral", "intelligence")


def parse_tokens() -> dict[str, dict[str, str]]:
    text = TOKENS.read_text(encoding="utf-8")
    themes: dict[str, dict[str, str]] = {}
    for name, pattern in (("dark", DARK_BLOCK), ("light", LIGHT_BLOCK)):
        match = pattern.search(text)
        if not match:
            raise SystemExit(f"Could not find the {name} token block.")
        raw = {
            key.removeprefix("--vx-color-"): value.strip()
            for key, value in TOKEN.findall(match.group("body"))
        }
        resolved: dict[str, str] = {}

        def resolve(
            key: str,
            seen: set[str] | None = None,
            *,
            raw: dict[str, str] = raw,
            resolved: dict[str, str] = resolved,
        ) -> str:
            if key in resolved:
                return resolved[key]
            if seen is None:
                seen = set()
            if key in seen or key not in raw:
                raise KeyError(key)
            seen.add(key)
            value = raw[key]
            alias = VAR.fullmatch(value)
            if alias:
                value = resolve(alias.group(1), seen)
            if not HEX_VALUE.fullmatch(value):
                raise KeyError(key)
            resolved[key] = value.lower()
            return resolved[key]

        for key in raw:
            try:
                resolve(key)
            except KeyError:
                continue
        themes[name] = resolved
    return themes


def rgb(hex_color: str) -> tuple[int, int, int]:
    value = hex_color.lstrip("#")
    return (
        int(value[0:2], 16),
        int(value[2:4], 16),
        int(value[4:6], 16),
    )


def blend(foreground: str, background: str, alpha: float) -> str:
    fg = rgb(foreground)
    bg = rgb(background)
    mixed = tuple(round(fg[index] * alpha + bg[index] * (1 - alpha)) for index in range(3))
    return "#" + "".join(f"{channel:02x}" for channel in mixed)


def luminance(color: str) -> float:
    channels = []
    for channel in rgb(color):
        value = channel / 255
        channels.append(value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def ratio(foreground: str, background: str) -> float:
    high, low = sorted((luminance(foreground), luminance(background)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def run() -> tuple[list[str], int]:
    themes = parse_tokens()
    rows: list[str] = []
    failures = 0
    for theme, tokens in themes.items():
        for label, foreground_key, background_key, threshold in PAIRS:
            foreground = tokens[foreground_key]
            background = tokens[background_key]
            value = ratio(foreground, background)
            passed = value >= threshold
            failures += not passed
            rows.append(
                f"{theme:5} {label:34} {value:5.2f}:1  >= {threshold:.1f}  "
                f"{'PASS' if passed else 'FAIL'}"
            )

        selected_nav = blend(tokens["accent-foreground"], tokens["bg-sidebar"], 0.10)
        selected_value = ratio(tokens["accent-default"], selected_nav)
        selected_passed = selected_value >= 4.5
        failures += not selected_passed
        rows.append(
            f"{theme:5} {'accent / selected nav':34} {selected_value:5.2f}:1  "
            f">= 4.5  {'PASS' if selected_passed else 'FAIL'}"
        )

        for status in STATUS:
            foreground = tokens[f"status-{status}"]
            for surface in ("bg-canvas", "bg-surface"):
                tinted = blend(foreground, tokens[surface], 0.12)
                value = ratio(foreground, tinted)
                passed = value >= 4.5
                failures += not passed
                rows.append(
                    f"{theme:5} status-{status} / {surface} tint  {value:5.2f}:1  "
                    f">= 4.5  {'PASS' if passed else 'FAIL'}"
                )
    return rows, failures


if __name__ == "__main__":
    rows, failures = run()
    print("\n".join(rows))
    if failures:
        print(f"\nContrast failures: {failures}")
        raise SystemExit(1)
    print(f"\nContrast OK ({len(rows)} checks)")
