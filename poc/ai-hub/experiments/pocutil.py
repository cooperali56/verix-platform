"""PoC 共享断言辅助：记录 PASS/FAIL，输出结构化结果。"""
from __future__ import annotations

import json
import time
from typing import Any


class Reporter:
    def __init__(self, name: str) -> None:
        self.name = name
        self.results: list[dict[str, Any]] = []
        self._start = time.time()

    def check(self, assertion: str, ok: bool, detail: str = "") -> None:
        status = "PASS" if ok else "FAIL"
        self.results.append({"assertion": assertion, "status": status, "detail": detail})
        print(f"[{status}] {assertion}" + (f"  -- {detail}" if detail else ""))

    def blocked(self, assertion: str, detail: str = "") -> None:
        self.results.append({"assertion": assertion, "status": "BLOCKED", "detail": detail})
        print(f"[BLOCKED] {assertion}" + (f"  -- {detail}" if detail else ""))

    def ok(self) -> bool:
        return all(r["status"] in ("PASS", "BLOCKED") for r in self.results)

    def summary(self) -> dict[str, Any]:
        passed = sum(1 for r in self.results if r["status"] == "PASS")
        blocked = sum(1 for r in self.results if r["status"] == "BLOCKED")
        failed = sum(1 for r in self.results if r["status"] == "FAIL")
        overall = "FAIL" if failed else ("PARTIAL" if blocked else "PASS")
        return {
            "experiment": self.name,
            "total": len(self.results),
            "passed": passed,
            "blocked": blocked,
            "failed": failed,
            "overall": overall,
            "elapsed_seconds": round(time.time() - self._start, 3),
            "results": self.results,
        }

    def dump(self) -> str:
        return json.dumps(self.summary(), ensure_ascii=False, indent=2)


def fmt(*args: Any) -> str:
    return " ".join(str(a) for a in args)
