from dataclasses import dataclass
from graphlib import CycleError, TopologicalSorter

from fastapi import APIRouter


@dataclass(frozen=True, slots=True)
class ModuleManifest:
    key: str
    dependencies: tuple[str, ...] = ()
    routers: tuple[APIRouter, ...] = ()
    permissions: tuple[str, ...] = ()


def resolve_modules(manifests: tuple[ModuleManifest, ...]) -> tuple[ModuleManifest, ...]:
    modules: dict[str, ModuleManifest] = {}
    permissions: dict[str, str] = {}
    for manifest in manifests:
        if manifest.key in modules:
            raise ValueError(f"Duplicate module: {manifest.key}")
        modules[manifest.key] = manifest
        for code in manifest.permissions:
            if code in permissions:
                raise ValueError(
                    f"Permission {code} is registered by {permissions[code]} and {manifest.key}"
                )
            permissions[code] = manifest.key

    for manifest in manifests:
        missing = set(manifest.dependencies) - modules.keys()
        if missing:
            raise ValueError(f"Module {manifest.key} requires missing modules: {sorted(missing)}")

    graph = TopologicalSorter({key: module.dependencies for key, module in modules.items()})
    try:
        return tuple(modules[key] for key in graph.static_order())
    except CycleError as exc:
        raise ValueError("Module dependency cycle", exc.args[1]) from None
