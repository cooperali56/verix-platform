"""AI Scene 定义与受控注册表。

Scene 描述业务需要的 AI 能力（不是 AI 资产）。定义由平台/业务模块在代码中声明，
不接受运行时任意注册，避免成为绕过权限与治理的入口。
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, cast

from .contracts import InvalidConfiguration


class SceneMode(StrEnum):
    SYNC = "sync"
    ASYNC = "async"
    STREAM = "stream"


class RiskLevel(StrEnum):
    R0 = "R0"  # 只读
    R1 = "R1"  # 低风险受控写入 / 草稿
    R2 = "R2"  # 需审批
    R3 = "R3"  # 默认拒绝


class AdoptionMode(StrEnum):
    SUGGEST = "suggest"
    PREVIEW_APPLY = "preview_apply"
    AUTO_DRAFT = "auto_draft"
    AUTO_EXECUTE = "auto_execute"


@dataclass(frozen=True, slots=True)
class OutputMapping:
    """场景输出映射到业务候选的声明式规则（无代码生成）。"""

    items_path: str
    field_map: dict[str, str] = field(default_factory=dict[str, str])
    required_fields: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class SceneDefinition:
    key: str
    module: str
    name: str
    description: str
    contract_version: str
    input_schema: dict[str, Any]
    output_schema: dict[str, Any]
    mode: SceneMode
    context_requirements: tuple[str, ...]
    permissions: tuple[str, ...]
    risk: RiskLevel
    adoption: AdoptionMode
    output_mapping: OutputMapping
    execution_type: str | None = None
    business_object_type: str = ""
    notes: str = ""


_SCENES: dict[str, SceneDefinition] = {}


def register(scene: SceneDefinition) -> None:
    if scene.key in _SCENES:
        raise ValueError(f"Duplicate scene key: {scene.key}")
    _SCENES[scene.key] = scene


def get(key: str) -> SceneDefinition:
    scene = _SCENES.get(key)
    if scene is None:
        raise InvalidConfiguration(f"未注册的 Scene: {key}")
    return scene


def all_scenes() -> list[SceneDefinition]:
    return sorted(_SCENES.values(), key=lambda item: item.key)


def keys() -> set[str]:
    return set(_SCENES)


# ---------------------------------------------------------------------------
# Schema 兼容性（保守、可测试）
# ---------------------------------------------------------------------------


def _types(value: object) -> set[str]:
    if not isinstance(value, dict):
        return set()
    schema: dict[str, Any] = cast(dict[str, Any], value)
    declared: Any = schema.get("type")
    if isinstance(declared, str):
        return {declared}
    if isinstance(declared, list):
        return {str(item) for item in cast(list[Any], declared) if isinstance(item, str)}
    return set()


def schema_compatible(required: dict[str, Any], provided: dict[str, Any]) -> tuple[bool, str]:
    """保守兼容判定：Capability 输出必须覆盖 Scene 声明的结构与类型。

    规则（无法证明兼容即拒绝，不做隐式转换）：
    1. 类型集合必须一致（多类型声明需与要求一致）。
    2. Scene 要求的对象属性必须全部存在，且递归兼容。
    3. Scene 要求的数组，其 items 必须递归兼容。
    4. 其余额外属性允许（向后兼容的加字段）。
    """
    if not required:
        return True, "no_requirement"
    req_types = _types(required)
    prov_types = _types(provided)
    if req_types != prov_types:
        return False, f"type_mismatch:{sorted(req_types)}!={sorted(prov_types)}"

    if "object" in req_types:
        req_props: Any = required.get("properties") or {}
        prov_props: Any = provided.get("properties") or {}
        if not isinstance(req_props, dict):
            return False, "invalid_requirement_properties"
        prov_map: dict[str, Any] = (
            cast(dict[str, Any], prov_props) if isinstance(prov_props, dict) else {}
        )
        req_map = cast(dict[str, Any], req_props)
        for name, req_schema in req_map.items():
            if name not in prov_map:
                return False, f"missing_property:{name}"
            provided_schema: Any = prov_map.get(name)
            ok, reason = schema_compatible(
                cast(dict[str, Any], req_schema) if isinstance(req_schema, dict) else {},
                cast(dict[str, Any], provided_schema) if isinstance(provided_schema, dict) else {},
            )
            if not ok:
                return False, f"{name}.{reason}"
        req_list: Any = required.get("required") or []
        prov_list: Any = provided.get("required") or []
        req_required = {str(x) for x in cast(list[Any], req_list) if isinstance(x, str)}
        prov_required = {str(x) for x in cast(list[Any], prov_list) if isinstance(x, str)}
        if not req_required <= prov_required:
            return False, f"requirement_not_required:{sorted(req_required - prov_required)}"

    if "array" in req_types:
        req_items: Any = required.get("items")
        prov_items: Any = provided.get("items")
        ok, reason = schema_compatible(
            cast(dict[str, Any], req_items) if isinstance(req_items, dict) else {},
            cast(dict[str, Any], prov_items) if isinstance(prov_items, dict) else {},
        )
        if not ok:
            return False, f"items.{reason}"
    return True, "compatible"


def binding_compatible(scene: SceneDefinition, capability: dict[str, Any]) -> tuple[bool, str]:
    """Scene 与 Capability 契约兼容性（输入要求 + 输出覆盖）。"""
    cap_input: Any = capability.get("input_schema") or {}
    cap_output: Any = capability.get("output_schema") or {}
    ok, reason = schema_compatible(
        scene.input_schema, cast(dict[str, Any], cap_input) if isinstance(cap_input, dict) else {}
    )
    if not ok:
        return False, f"input:{reason}"
    ok, reason = schema_compatible(
        scene.output_schema,
        cast(dict[str, Any], cap_output) if isinstance(cap_output, dict) else {},
    )
    if not ok:
        return False, f"output:{reason}"
    if scene.execution_type and capability.get("execution_type") != scene.execution_type:
        return False, f"execution_type:{scene.execution_type}"
    return True, "compatible"


_JSON_TYPES: dict[str, tuple[type, ...]] = {
    "object": (dict,),
    "array": (list,),
    "string": (str,),
    "integer": (int,),
    "number": (int, float),
    "boolean": (bool,),
}


def validate_payload(payload: object, schema: dict[str, Any]) -> tuple[bool, str]:
    """按 JSON Schema 子集校验真实数据（不是 schema 之间的比较）。"""
    declared: Any = schema.get("type")
    if isinstance(declared, str):
        expected = _JSON_TYPES.get(declared)
        if expected is None:
            return True, "unknown_type_skipped"
        if declared in ("integer", "number") and isinstance(payload, bool):
            return False, f"type_mismatch:{declared}"
        if not isinstance(payload, expected):
            return False, f"type_mismatch:{declared}:{type(payload).__name__}"
    if isinstance(payload, dict):
        data: dict[str, Any] = cast(dict[str, Any], payload)
        required: Any = schema.get("required") or []
        for name in cast(list[Any], required):
            if isinstance(name, str) and name not in data:
                return False, f"missing_required:{name}"
        properties: Any = schema.get("properties") or {}
        if isinstance(properties, dict):
            props: dict[str, Any] = cast(dict[str, Any], properties)
            for name, sub_schema in props.items():
                if name in data and isinstance(sub_schema, dict):
                    ok, reason = validate_payload(data[name], cast(dict[str, Any], sub_schema))
                    if not ok:
                        return False, f"{name}.{reason}"
    if isinstance(payload, list):
        items_schema: Any = schema.get("items")
        if isinstance(items_schema, dict):
            for index, item in enumerate(cast(list[Any], payload)):
                ok, reason = validate_payload(item, cast(dict[str, Any], items_schema))
                if not ok:
                    return False, f"items[{index}].{reason}"
    return True, "valid"
