"""受控原生 Tool 注册：可信内置逻辑经注册表提供，禁止脚本执行。"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from .contracts import InvalidConfiguration


@dataclass(frozen=True, slots=True)
class NativeTool:
    name: str
    description: str
    parameters: dict[str, Any]
    entrypoint: Callable[..., Any]


_NATIVE_TOOLS: dict[str, NativeTool] = {}


def register(
    name: str, description: str, parameters: dict[str, Any], entrypoint: Callable[..., Any]
) -> None:
    if name in _NATIVE_TOOLS:
        raise ValueError(f"Duplicate native tool registration: {name}")
    _NATIVE_TOOLS[name] = NativeTool(name, description, parameters, entrypoint)


def get(name: str) -> NativeTool:
    tool = _NATIVE_TOOLS.get(name)
    if tool is None:
        raise InvalidConfiguration(f"未注册的原生 Tool: {name}")
    return tool


def names() -> set[str]:
    return set(_NATIVE_TOOLS)
