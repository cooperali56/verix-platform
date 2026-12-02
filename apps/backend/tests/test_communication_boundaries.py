from ast import AsyncFunctionDef, Attribute, Call, FunctionDef, Name, Subscript, parse, walk
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import cast

from grimp import build_graph
from pytest import raises

from verix.core.config import Settings
from verix.main import create_app
from verix.module_manifest import ModuleManifest

MODULES = Path(__file__).resolve().parents[1] / "src" / "verix" / "modules"
PREFIX = "verix.modules."
LIFECYCLE = {
    "begin",
    "begin_nested",
    "commit",
    "rollback",
    "close",
    "aclose",
    "reset",
    "invalidate",
}


def check_dependencies(
    imports: Sequence[tuple[str, str]], declared: Mapping[str, Sequence[str]]
) -> None:
    for source, target in imports:
        consumer = source.removeprefix(PREFIX).partition(".")[0]
        provider, _, entry = target.removeprefix(PREFIX).partition(".")
        if consumer == provider:
            continue
        if provider not in declared.get(consumer, ()):
            raise ValueError(f"Undeclared module dependency: {source} -> {target}")
        if entry not in {"contracts", "public"}:
            raise ValueError(f"Cross-module import outside public contract: {source} -> {target}")


@dataclass(frozen=True)
class LifecycleViolation:
    method: str
    line: int


def borrowed_session_violations(source: str) -> list[LifecycleViolation]:
    result: list[LifecycleViolation] = []
    for node in walk(parse(source)):
        if not isinstance(node, (AsyncFunctionDef, FunctionDef)):
            continue
        arguments = (*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs)
        borrowed = {
            arg.arg
            for arg in arguments
            if arg.annotation
            and not isinstance(arg.annotation, Subscript)
            and any(
                (isinstance(part, Name) and part.id == "AsyncSession")
                or (isinstance(part, Attribute) and part.attr == "AsyncSession")
                for part in walk(arg.annotation)
            )
        }
        for call in walk(node):
            if (
                isinstance(call, Call)
                and isinstance(call.func, Attribute)
                and isinstance(call.func.value, Name)
                and call.func.value.id in borrowed
                and call.func.attr in LIFECYCLE
            ):
                result.append(LifecycleViolation(call.func.attr, call.lineno))
    return result


def test_declared_public_module_imports(config: Settings) -> None:
    manifests = cast(tuple[ModuleManifest, ...], create_app(config).state.module_manifests)
    graph = build_graph("verix", cache_dir=None)
    imports = [
        (source, target)
        for source in graph.modules
        if source.startswith(PREFIX)
        for target in graph.find_modules_directly_imported_by(source)
        if target.startswith(PREFIX)
    ]
    check_dependencies(imports, {module.key: module.dependencies for module in manifests})


def test_reject_undeclared_dependency_and_internal_import() -> None:
    with raises(ValueError, match="Undeclared"):
        check_dependencies([("verix.modules.audit.api", "verix.modules.identity.public")], {})
    with raises(ValueError, match="outside public contract"):
        check_dependencies(
            [("verix.modules.tasks.api", "verix.modules.identity.models")],
            {"tasks": ("identity",)},
        )


def test_borrowed_sessions_in_modules_do_not_control_transactions() -> None:
    for source in MODULES.rglob("*.py"):
        assert not borrowed_session_violations(source.read_text()), source


def test_detect_illegal_borrowed_session_operations() -> None:
    for method in sorted(LIFECYCLE):
        assert borrowed_session_violations(
            f"async def invalid(db: AsyncSession | None):\n    await db.{method}()\n"
        ) == [LifecycleViolation(method, 2)]
    assert not borrowed_session_violations(
        "async def valid(db: AsyncSession):\n    await db.flush()\n"
        "async def owner(factory: async_sessionmaker[AsyncSession]):\n"
        "    async with factory.begin():\n        pass\n"
    )
