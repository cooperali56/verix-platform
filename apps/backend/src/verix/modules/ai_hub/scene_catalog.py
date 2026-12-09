"""首批业务场景定义（BIZ-01 / BIZ-02）与测试用场景。

业务模块尚未实现时，Scene 仍按真实业务契约声明；真实采用路径标记 BLOCKED。
"""

from __future__ import annotations

from typing import Any

from .scenes import (
    AdoptionMode,
    OutputMapping,
    RiskLevel,
    SceneDefinition,
    SceneMode,
    register,
)

TESTCASE_INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "requirement_id": {"type": "string"},
        "requirement_text": {"type": "string"},
        "test_types": {"type": "array", "items": {"type": "string"}},
        "project_constraints": {"type": "object"},
    },
}

TESTCASE_OUTPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "test_cases": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "steps": {"type": "array", "items": {"type": "string"}},
                    "expected": {"type": "string"},
                    "priority": {"type": "string"},
                },
                "required": ["title", "steps", "expected"],
            },
        },
        "risks": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["test_cases"],
}

API_TEST_INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "interface_id": {"type": "string"},
        "environment": {"type": "string"},
        "test_data": {"type": "object"},
        "constraints": {"type": "object"},
    },
}

API_TEST_OUTPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "execution": {
            "type": "object",
            "properties": {
                "status_code": {"type": "integer"},
                "duration_ms": {"type": "integer"},
                "request_summary": {"type": "string"},
                "response_summary": {"type": "string"},
            },
            "required": ["status_code"],
        },
        "assertions": {"type": "array", "items": {"type": "object"}},
        "analysis": {"type": "string"},
        "failure_reason": {"type": "string"},
    },
    "required": ["execution"],
}


def _register_builtins() -> None:
    register(
        SceneDefinition(
            key="testcase.generate",
            module="testcase",
            name="测试用例智能生成",
            description="根据授权需求生成测试用例候选，由测试用例领域服务校验并保存。",
            contract_version="1.0.0",
            input_schema=TESTCASE_INPUT_SCHEMA,
            output_schema=TESTCASE_OUTPUT_SCHEMA,
            mode=SceneMode.ASYNC,
            context_requirements=("requirement", "project"),
            permissions=("testcase:write",),
            risk=RiskLevel.R1,
            adoption=AdoptionMode.PREVIEW_APPLY,
            output_mapping=OutputMapping(
                items_path="test_cases",
                field_map={
                    "title": "title",
                    "steps": "steps",
                    "expected": "expected",
                    "priority": "priority",
                },
                required_fields=("title", "steps", "expected"),
            ),
            execution_type="agent",
            business_object_type="testcase",
            notes="测试用例领域服务未实现时，采用阶段标记 BLOCKED。",
        )
    )
    register(
        SceneDefinition(
            key="api.test.execute",
            module="apitest",
            name="接口测试智能执行",
            description="对授权接口执行真实请求并给出断言结果与 AI 分析。",
            contract_version="1.0.0",
            input_schema=API_TEST_INPUT_SCHEMA,
            output_schema=API_TEST_OUTPUT_SCHEMA,
            mode=SceneMode.ASYNC,
            context_requirements=("interface", "environment", "project"),
            permissions=("apitest:execute",),
            risk=RiskLevel.R1,
            adoption=AdoptionMode.SUGGEST,
            output_mapping=OutputMapping(
                items_path="assertions",
                field_map={"name": "name", "passed": "passed", "detail": "detail"},
                required_fields=("name", "passed"),
            ),
            execution_type="agent",
            business_object_type="api_execution",
            notes="接口测试执行服务未实现时，真实请求结果标记 BLOCKED；不得由模型模拟响应。",
        )
    )
    # 集成契约验证用场景（非生产业务能力，命名与文档中明确标注 TEST）
    register(
        SceneDefinition(
            key="test.integration.echo",
            module="ai_hub_test_fixture",
            name="集成契约验证（测试夹具）",
            description="仅用于验证 Scene/Binding/Runtime/采用链路，不是生产业务场景。",
            contract_version="1.0.0",
            input_schema={
                "type": "object",
                "properties": {"requirement": {"type": "string"}},
            },
            output_schema={
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "steps": {"type": "array", "items": {"type": "string"}},
                    "expected": {"type": "string"},
                },
                "required": ["title", "steps", "expected"],
            },
            mode=SceneMode.ASYNC,
            context_requirements=("project",),
            permissions=(),
            risk=RiskLevel.R1,
            adoption=AdoptionMode.PREVIEW_APPLY,
            output_mapping=OutputMapping(
                items_path="",
                field_map={"title": "title", "steps": "steps", "expected": "expected"},
                required_fields=("title", "steps", "expected"),
            ),
            execution_type="agent",
            business_object_type="integration_fixture",
            notes="测试夹具：不得作为真实业务集成证据。",
        )
    )


_register_builtins()
