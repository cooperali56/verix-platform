"""受控原生 Tool 注册表：仅登记可信、纯计算、无副作用的内置工具。

脚本类与任意代码执行不在此列（沙箱延期，禁止不可信代码执行）。
"""

from __future__ import annotations

from .registry import names, register


def _add(a: int, b: int) -> int:
    return a + b


def _echo(text: str) -> str:
    return text


def register_native_tools() -> None:
    """幂等注册内置原生 Tool。"""
    existing = names()
    if "add" not in existing:
        register(
            "add",
            "两个整数相加",
            {
                "type": "object",
                "properties": {"a": {"type": "integer"}, "b": {"type": "integer"}},
                "required": ["a", "b"],
                "additionalProperties": False,
            },
            _add,
        )
    if "echo" not in existing:
        register(
            "echo",
            "回显输入文本",
            {
                "type": "object",
                "properties": {"text": {"type": "string"}},
                "required": ["text"],
                "additionalProperties": False,
            },
            _echo,
        )
