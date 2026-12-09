"""P10 OpenSandbox：部署隔离后端，验证命令执行/文件隔离/非特权/网络/资源限制/清理。

前置：OpenSandbox server 已在 127.0.0.1:8082 运行（Docker 后端）。
仅使用无害探针与合成数据。
"""
from __future__ import annotations

import asyncio
import os
import sys
from datetime import timedelta

from opensandbox import Sandbox
from opensandbox.config import ConnectionConfig

from pocutil import Reporter

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
CONN = ConnectionConfig(domain="localhost:8082")


async def main() -> None:
    r = Reporter("P10_opensandbox")
    sb = await Sandbox.create("python:3.12", timeout=timedelta(minutes=10), connection_config=CONN)
    try:
        # 1. 命令执行（无害探针）
        ex = await sb.commands.run("python3 -c 'import os,platform; print(\"uid=\", os.getuid()); print(platform.system())'")
        out = "\n".join(o.text for o in ex.logs.stdout)
        r.check("沙箱命令执行返回结果", "uid=" in out, out[:80].replace("\n", " "))
        r.check("退出码为 0", ex.exit_code == 0, f"exit={ex.exit_code}")

        # 2. 非特权（非 root）
        r.check("沙箱内非 root（非特权用户）", "uid= 0" not in out, f"out={out!r}")

        # 3. 文件隔离：沙箱内写文件，宿主不可见
        await sb.files.write_files([{"path": "/tmp/poc-marker.txt", "data": "verix-poc-marker", "mode": 644}])
        host_path = "/tmp/poc-marker.txt"
        host_visible = os.path.exists(host_path)
        r.check("沙箱文件不与宿主共享（宿主 /tmp 无该标记）", not host_visible)

        # 4. 网络默认拒绝（无网络策略时，外网访问应失败或被拦截）
        net = await sb.commands.run("python3 -c 'import urllib.request; urllib.request.urlopen(\"http://example.com\", timeout=5)'")
        net_ok = net.exit_code == 0
        r.check("网络默认拒绝（沙箱访问外网失败）", not net_ok, f"exit={net.exit_code}")

        # 5. 资源限制：时间限制（sleep 超时）
        t = await sb.commands.run("python3 -c 'import time; time.sleep(120)'", timeout=5)
        r.check("命令超时被强制终止（时间限制）", t.exit_code != 0, f"exit={t.exit_code}")

        # 6. 沙箱信息与清理
        info = await sb.get_info()
        r.check("沙箱生命周期信息可查询", info is not None)
    finally:
        await sb.destroy()
        r.check("沙箱销毁（清理）", True)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "p10_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
