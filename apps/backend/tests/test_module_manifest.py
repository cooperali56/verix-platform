from pathlib import Path
from shutil import copytree
from subprocess import run
from sys import executable

from pytest import mark, raises

from verix.module_manifest import ModuleManifest, resolve_modules


def test_module_dependencies_load_first() -> None:
    consumer = ModuleManifest("consumer", ("provider",), permissions=("consumer:read",))
    provider = ModuleManifest("provider", permissions=("provider:read",))
    assert resolve_modules((consumer, provider)) == (provider, consumer)


@mark.parametrize(
    ("modules", "message"),
    [
        ((ModuleManifest("a"), ModuleManifest("a")), "Duplicate module"),
        ((ModuleManifest("a", ("absent",)),), "requires missing modules"),
        ((ModuleManifest("a", ("b",)), ModuleManifest("b", ("a",))), "dependency cycle"),
        ((ModuleManifest("a", ("a",)),), "dependency cycle"),
        (
            (
                ModuleManifest("a", permissions=("item:read",)),
                ModuleManifest("b", permissions=("item:read",)),
            ),
            "Permission item:read",
        ),
    ],
)
def test_invalid_modules_fail_assembly(modules: tuple[ModuleManifest, ...], message: str) -> None:
    with raises(ValueError, match=message):
        resolve_modules(modules)


@mark.parametrize(
    ("owner_module", "model", "contract"),
    [
        ("identity", "User", "Identity implementation is private"),
        ("projects", "ProjectRecord", "Project implementation is private"),
    ],
)
def test_import_linter_rejects_cross_module_orm_access(
    tmp_path: Path, owner_module: str, model: str, contract: str
) -> None:
    backend = Path(__file__).resolve().parents[1]
    copytree(backend / "src" / "verix", tmp_path / "verix")
    config = tmp_path / "pyproject.toml"
    config.write_bytes((backend / "pyproject.toml").read_bytes())
    illegal = tmp_path / "verix" / "modules" / "tasks" / "boundary_probe.py"
    illegal.write_text(f"from verix.modules.{owner_module}.models import {model}\n")
    result = run(
        [
            executable,
            "-c",
            "from importlinter.cli import lint_imports_command; lint_imports_command()",
            "--no-cache",
        ],
        cwd=tmp_path,
        env={"PYTHONPATH": str(tmp_path)},
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert result.returncode == 1, result.stdout + result.stderr
    assert f"{contract} BROKEN" in result.stdout
    assert "verix.modules.tasks.boundary_probe" in result.stdout
