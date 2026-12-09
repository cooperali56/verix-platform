"""Runtime Provider：Agno 执行与 Direct LLM 执行，共享统一契约。

Agno 为动态第三方 SDK，其公开调用在本模块内统一收敛到 `Any` 边界，
避免框架专有类型泄漏到 VERIX 领域与业务层。
"""

from __future__ import annotations

import json
import os
import time
from collections.abc import AsyncIterator
from typing import Any, cast

from .contracts import (
    ExecutionRequest,
    ExecutionResult,
    InvalidConfiguration,
    ProviderCapabilities,
    ResolvedExecution,
)


def _model_config(model: dict[str, Any] | None) -> dict[str, str]:
    if not model:
        raise InvalidConfiguration("执行快照缺少模型配置")
    base_url = model.get("base_url")
    model_id = model.get("model")
    if not base_url or not model_id:
        raise InvalidConfiguration("模型配置缺少 base_url 或 model")
    api_key = model.get("api_key")
    if not api_key:
        env = model.get("api_key_env")
        api_key = os.environ.get(env or "")
    if not api_key:
        raise InvalidConfiguration("模型凭据不可用（缺少 api_key 或 api_key_env）")
    return {"base_url": str(base_url), "model": str(model_id), "api_key": str(api_key)}


def _parse_json(text: str) -> dict[str, Any]:
    text = (text or "").strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]
    try:
        value: Any = json.loads(text)
    except json.JSONDecodeError:
        return {"result": text}
    if isinstance(value, dict):
        return cast(dict[str, Any], value)
    return {"result": value}


def _tokens(metrics: Any, field: str) -> int | None:
    """未知用量返回 None，绝不把"未知"记成 0（避免被解释为费用为零）。"""
    if metrics is None:
        return None
    value = getattr(metrics, field, None)
    return int(value) if isinstance(value, int) else None


def _usage(metrics: Any, started: float) -> dict[str, Any]:
    return {
        "input_tokens": _tokens(metrics, "input_tokens"),
        "output_tokens": _tokens(metrics, "output_tokens"),
        "duration_ms": int((time.monotonic() - started) * 1000),
        "cost_known": False,
    }


_AGNO_FAILURE_STATES = {"error", "cancelled", "failed", "timed_out"}


def _agno_failure(response: Any) -> str | None:
    """识别 Agno 以 RunStatus/error_cause 表达的执行失败（不把错误文本当成功输出）。"""
    status = str(getattr(response, "status", "") or "").rsplit(".", 1)[-1].lower()
    cause = getattr(response, "error_cause", None)
    if status in _AGNO_FAILURE_STATES or cause is not None:
        detail = str(getattr(response, "content", "") or cause or status)
        return detail[:2000] or "agent_error"
    return None


def _content_as_output(content: Any) -> dict[str, Any]:
    if isinstance(content, dict):
        return cast(dict[str, Any], content)
    return {"result": str(content or "")}


class DirectProvider:
    """轻量 Direct LLM Provider：openai SDK 直连，不经 Agno。"""

    name = "direct"

    def capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            execute=True,
            stream=True,
            cancel=False,
            resume=False,
            execution_types=("direct_llm",),
        )

    async def execute(self, request: ExecutionRequest) -> ExecutionResult:
        from openai import OpenAI

        started = time.monotonic()
        cfg = _model_config(request.resolved.model)
        client = OpenAI(
            base_url=cfg["base_url"],
            api_key=cfg["api_key"],
            timeout=60,
            http_client=_bare_http_client(),
        )
        messages: list[Any] = [
            {"role": "system", "content": _system_prompt(request.resolved)},
            {"role": "user", "content": json.dumps(request.input, ensure_ascii=False)},
        ]
        try:
            response = client.chat.completions.create(
                model=cfg["model"],
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0,
            )
        except Exception as exc:  # noqa: BLE001
            return ExecutionResult(
                output={},
                usage={},
                error_code="model_error",
                error_message=str(exc)[:2000],
            )
        output = _parse_json(response.choices[0].message.content or "{}")
        usage_obj = getattr(response, "usage", None)
        usage = {
            "input_tokens": _tokens(usage_obj, "prompt_tokens"),
            "output_tokens": _tokens(usage_obj, "completion_tokens"),
            "duration_ms": int((time.monotonic() - started) * 1000),
            "cost_known": False,
        }
        return ExecutionResult(output=output, usage=usage)

    async def stream(self, request: ExecutionRequest) -> AsyncIterator[dict[str, Any]]:  # type: ignore[override]
        """真实增量文本流；最终结果仍以持久化 Run/Output 为准。"""
        from openai import OpenAI

        cfg = _model_config(request.resolved.model)
        client = OpenAI(
            base_url=cfg["base_url"],
            api_key=cfg["api_key"],
            timeout=60,
            http_client=_bare_http_client(),
        )
        messages: list[Any] = [
            {"role": "system", "content": _system_prompt(request.resolved)},
            {"role": "user", "content": json.dumps(request.input, ensure_ascii=False)},
        ]
        try:
            stream = client.chat.completions.create(
                model=cfg["model"],
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0,
                stream=True,
            )
            for chunk in stream:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yield {"type": "model.delta", "text": delta}
        except Exception as exc:  # noqa: BLE001
            yield {"type": "model.error", "error_code": "model_error", "message": str(exc)[:500]}


class AgnoProvider:
    """Agno Provider：复用 Agno 原生 Agent/Workflow/Tool 执行。"""

    name = "agno"

    def capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            execute=True,
            stream=True,
            cancel=False,
            resume=False,
            execution_types=("direct_llm", "agent", "workflow", "tool"),
        )

    async def execute(self, request: ExecutionRequest) -> ExecutionResult:
        execution_type = request.resolved.execution_type
        if execution_type == "agent":
            return await self._run_agent(request)
        if execution_type == "workflow":
            return await self._run_workflow(request)
        if execution_type == "tool":
            return await self._run_tool(request)
        if execution_type == "direct_llm":
            return await self._run_direct(request)
        raise InvalidConfiguration(f"Agno 不支持的执行类型: {execution_type}")

    async def _run_direct(self, request: ExecutionRequest) -> ExecutionResult:
        started = time.monotonic()
        agent = _agno_agent(instructions=_system_prompt(request.resolved), request=request)
        try:
            response: Any = agent.run(json.dumps(request.input, ensure_ascii=False))
        except Exception as exc:  # noqa: BLE001
            return ExecutionResult(
                output={}, usage={}, error_code="model_error", error_message=str(exc)[:2000]
            )
        output = _parse_json(str(getattr(response, "content", "") or "{}"))
        return ExecutionResult(
            output=output, usage=_usage(getattr(response, "metrics", None), started)
        )

    async def _run_agent(self, request: ExecutionRequest) -> ExecutionResult:
        started = time.monotonic()
        asset = request.resolved.asset or {}
        tools = await _build_tools(asset.get("tools") or [])
        agent = _agno_agent(
            instructions=str(asset.get("instructions") or ""), request=request, tools=tools
        )
        try:
            response: Any = agent.run(json.dumps(request.input, ensure_ascii=False))
        except Exception as exc:  # noqa: BLE001
            return ExecutionResult(
                output={}, usage={}, error_code="agent_error", error_message=str(exc)[:2000]
            )
        failure = _agno_failure(response)
        if failure is not None:
            return ExecutionResult(
                output={},
                usage=_usage(getattr(response, "metrics", None), started),
                error_code="agent_error",
                error_message=failure,
            )
        output = _content_as_output(getattr(response, "content", None))
        return ExecutionResult(
            output=output, usage=_usage(getattr(response, "metrics", None), started)
        )

    async def _run_workflow(self, request: ExecutionRequest) -> ExecutionResult:
        started = time.monotonic()
        workflow = _agno_workflow(asset=request.resolved.asset or {}, request=request)
        try:
            response: Any = workflow.run(input=request.input)
        except Exception as exc:  # noqa: BLE001
            return ExecutionResult(
                output={}, usage={}, error_code="workflow_error", error_message=str(exc)[:2000]
            )
        failure = _agno_failure(response)
        if failure is not None:
            return ExecutionResult(
                output={}, usage={}, error_code="workflow_error", error_message=failure
            )
        output = _content_as_output(getattr(response, "content", None))
        return ExecutionResult(
            output=output, usage={"duration_ms": int((time.monotonic() - started) * 1000)}
        )

    async def _run_tool(self, request: ExecutionRequest) -> ExecutionResult:
        import httpx

        from .registry import get as get_native_tool

        started = time.monotonic()
        asset = request.resolved.asset or {}
        tool_type = asset.get("tool_type")
        if tool_type == "http":
            url = asset.get("url")
            method = str(asset.get("method") or "POST").upper()
            headers: dict[str, str] = cast(dict[str, str], asset.get("headers") or {})
            allow_private = bool(asset.get("allow_private_network"))
            try:
                # 执行期复核：防止 DNS 重绑定把发布时合法的域名解析到内网
                from .domain import validate_http_url

                validate_http_url(str(url), allow_private_network=allow_private)
                async with httpx.AsyncClient(
                    timeout=30, trust_env=False, follow_redirects=False
                ) as client:
                    if method == "GET":
                        resp = await client.get(str(url), params=request.input, headers=headers)
                    else:
                        resp = await client.request(
                            method, str(url), json=request.input, headers=headers
                        )
                    resp.raise_for_status()
                output = _parse_json(resp.text)
            except Exception as exc:  # noqa: BLE001
                return ExecutionResult(
                    output={}, usage={}, error_code="tool_error", error_message=str(exc)[:2000]
                )
            return ExecutionResult(
                output=output, usage={"duration_ms": int((time.monotonic() - started) * 1000)}
            )
        if tool_type == "mcp":
            return await self._run_mcp_tool(request, asset, started)
        if tool_type == "native":
            name = asset.get("command") or asset.get("name")
            if not name:
                return ExecutionResult(
                    output={},
                    usage={},
                    error_code="tool_error",
                    error_message="原生 Tool 缺少 name",
                )
            try:
                native = get_native_tool(str(name))
                result: Any = native.entrypoint(**request.input)
            except Exception as exc:  # noqa: BLE001
                return ExecutionResult(
                    output={}, usage={}, error_code="tool_error", error_message=str(exc)[:2000]
                )
            return ExecutionResult(
                output={"result": result},
                usage={"duration_ms": int((time.monotonic() - started) * 1000)},
            )
        if tool_type == "script":
            return ExecutionResult(
                output={},
                usage={},
                error_code="script_execution_denied",
                error_message="脚本执行已禁用",
            )
        return ExecutionResult(
            output={},
            usage={},
            error_code="tool_error",
            error_message=f"不支持的工具类型: {tool_type}",
        )

    async def _run_mcp_tool(
        self, request: ExecutionRequest, asset: dict[str, Any], started: float
    ) -> ExecutionResult:
        """调用授权内部 MCP Tool（连接配置来自发布快照锁定的 mcp_connection 资源）。"""
        server_id = str(asset.get("mcp_server_id") or "")
        tool_name = str(asset.get("command") or "")
        servers: Any = request.resolved.dependencies.get("mcp_servers") or {}
        server: Any = (
            cast(dict[str, Any], servers).get(server_id) if isinstance(servers, dict) else None
        )
        if not isinstance(server, dict):
            return ExecutionResult(
                output={},
                usage={},
                error_code="mcp_not_authorized",
                error_message="MCP 连接未在发布快照中授权",
            )
        try:
            output = await _call_mcp_tool(cast(dict[str, Any], server), tool_name, request.input)
        except Exception as exc:  # noqa: BLE001
            return ExecutionResult(
                output={}, usage={}, error_code="mcp_error", error_message=str(exc)[:2000]
            )
        return ExecutionResult(
            output=output, usage={"duration_ms": int((time.monotonic() - started) * 1000)}
        )

    async def stream(self, request: ExecutionRequest) -> AsyncIterator[dict[str, Any]]:  # type: ignore[override]
        """基于 Agno 原生 stream 的增量输出；不支持流式的执行类型明确报错。"""
        if request.resolved.execution_type != "agent":
            raise NotImplementedError(
                f"Agno Provider 不支持 {request.resolved.execution_type} 的流式执行"
            )
        import asyncio

        asset = request.resolved.asset or {}
        tools = await _build_tools(asset.get("tools") or [])
        agent = _agno_agent(
            instructions=str(asset.get("instructions") or ""), request=request, tools=tools
        )
        queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()

        async def produce() -> None:
            try:
                for chunk in agent.run(json.dumps(request.input, ensure_ascii=False), stream=True):
                    text = getattr(chunk, "content", None)
                    if isinstance(text, str) and text:
                        await queue.put({"type": "model.delta", "text": text})
                await queue.put({"type": "model.completed"})
            except Exception as exc:  # noqa: BLE001
                await queue.put(
                    {"type": "model.error", "error_code": "model_error", "message": str(exc)[:500]}
                )
            finally:
                await queue.put(None)

        task = asyncio.create_task(produce())
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                yield item
        finally:
            if not task.done():
                task.cancel()


# ---------------------------------------------------------------------------
# Agno 边界：构造与调用集中在此，返回值统一为 Any
# ---------------------------------------------------------------------------


async def _call_mcp_tool(
    server: dict[str, Any], tool_name: str, arguments: dict[str, Any]
) -> dict[str, Any]:
    """通过 Agno MCPTools 建立受控连接并调用指定工具。"""
    from agno.tools.mcp import MCPTools

    transport = str(server.get("transport") or "stdio")
    client: Any
    if transport == "stdio":
        from mcp.client.stdio import StdioServerParameters

        command = server.get("command")
        if not command:
            raise InvalidConfiguration("MCP stdio 连接缺少 command")
        raw_args: Any = server.get("args") or []
        args: list[str] = (
            [str(a) for a in cast(list[Any], raw_args)] if isinstance(raw_args, list) else []
        )
        params = StdioServerParameters(command=str(command), args=args)
        client = MCPTools(server_params=params, name="verix-mcp")
    else:
        url = server.get("url")
        if not url:
            raise InvalidConfiguration("MCP HTTP 连接缺少 url")
        client = MCPTools(url=str(url), transport="streamable-http", name="verix-mcp")
    await client.connect()
    try:
        await client.initialize()
        functions: Any = client.get_functions() or {}
        function: Any = (
            cast(dict[str, Any], functions).get(tool_name) if isinstance(functions, dict) else None
        )
        if function is None:
            raise InvalidConfiguration(f"MCP 服务未提供工具: {tool_name}")
        entrypoint: Any = getattr(function, "entrypoint", None)
        if not callable(entrypoint):
            raise InvalidConfiguration(f"MCP 工具不可调用: {tool_name}")
        result: Any = await cast(Any, entrypoint)(**arguments)
    finally:
        await client.close()
    content: Any = getattr(result, "content", None)
    meta: Any = getattr(result, "metadata", None)
    structured: Any = None
    if isinstance(meta, dict):
        structured = cast(dict[str, Any], meta).get("structured_content")
    if isinstance(structured, dict):
        return cast(dict[str, Any], structured)
    return _parse_json(str(content or "{}"))


def _bare_http_client() -> Any:
    """模型调用不继承宿主环境代理（trust_env=False），避免代理/SSRF 边界失控。"""
    import httpx

    return httpx.Client(timeout=60, trust_env=False)


def _agno_model(request: ExecutionRequest) -> Any:
    from agno.models.openai import OpenAIChat

    cfg = _model_config(request.resolved.model)
    return OpenAIChat(
        id=cfg["model"],
        base_url=cfg["base_url"],
        api_key=cfg["api_key"],
        http_client=_bare_http_client(),
    )


def _agno_agent(
    *, instructions: str, request: ExecutionRequest, tools: list[Any] | None = None
) -> Any:
    """构造 Agno Agent；Capability 声明 output_schema 时强制结构化输出。"""
    from agno.agent import Agent

    schema: Any = request.resolved.output_schema
    structured = bool(schema)
    return Agent(
        name="capability-agent",
        model=_agno_model(request),
        instructions=instructions,
        tools=tools or [],
        output_schema=schema if structured else None,
        # 第三方 OpenAI 兼容端点通常不支持 json_schema 严格模式；
        # JSON mode + Agno 侧解析在 DeepSeek 等端点可用（Batch 02 实测）。
        structured_outputs=False if structured else None,
        use_json_mode=structured,
    )


def _agno_workflow(*, asset: dict[str, Any], request: ExecutionRequest) -> Any:
    from agno.workflow import Workflow
    from agno.workflow.types import StepInput, StepOutput

    def make_step(instructions: str) -> Any:
        def step(inp: StepInput) -> StepOutput:
            agent = _agno_agent(instructions=instructions, request=request)
            resp: Any = agent.run(json.dumps(inp.input if inp.input else {}, ensure_ascii=False))
            return StepOutput(content=str(getattr(resp, "content", "") or ""))

        return step

    raw_steps: Any = asset.get("steps")
    specs: list[Any] = cast(list[Any], raw_steps) if isinstance(raw_steps, list) else []
    steps = [make_step(str(spec.get("instructions") or "")) for spec in specs]
    return Workflow(name="capability-workflow", steps=steps)


async def _build_tools(tool_specs: list[dict[str, Any]]) -> list[Any]:
    import agno.tools as agno_tools

    from .registry import get as get_native_tool

    factory: Any = agno_tools.tool  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    built: list[Any] = []
    for spec in tool_specs:
        if spec.get("tool_type") != "native":
            continue
        name = spec.get("command") or spec.get("name")
        if not name:
            continue
        built.append(_register_native_tool(factory, get_native_tool(str(name)), str(name)))
    return built


def _register_native_tool(tool_factory: Any, native: Any, name: str) -> Any:
    """构造受控原生 Tool 的 Agno 包装（工厂函数绑定，避免循环变量捕获）。"""

    @tool_factory(description=native.description)
    def _native_wrapper(**kwargs: Any) -> Any:
        return native.entrypoint(**kwargs)

    _native_wrapper.name = name
    return _native_wrapper


def _system_prompt(resolved: ResolvedExecution) -> str:
    asset = resolved.asset or {}
    instructions = asset.get("instructions")
    base = str(instructions) if instructions else "根据输入输出符合要求的结构化 JSON 结果。"
    schema: Any = resolved.output_schema
    if isinstance(schema, dict) and schema:
        base = (
            f"{base}\n\n必须只输出一个 JSON 对象，且严格符合以下 JSON Schema：\n"
            f"{json.dumps(schema, ensure_ascii=False)}"
        )
    return base


# Provider 注册表：业务侧只按名字选择，不依赖具体实现类型
PROVIDERS: dict[str, AgnoProvider | DirectProvider] = {
    "agno": AgnoProvider(),
    "direct": DirectProvider(),
}
