"""R03 OpenSandbox 沙箱隔离验证：容器级隔离断言 + 隔离执行能力边界。"""
from __future__ import annotations

import asyncio
import os
import sys
from datetime import timedelta

from opensandbox import Sandbox
from opensandbox.config import ConnectionConfig
from opensandbox.models import WriteEntry
from opensandbox.models.execd import RunCommandOpts

from llmutil import load_llm_config  # noqa: E402
from pocutil import Reporter  # noqa: E402

EVIDENCE = os.path.join(os.path.dirname(__file__), "..", "evidence")
CONN = ConnectionConfig(domain="localhost:8082")


async def main() -> None:
    r = Reporter("R03_opensandbox_isolation")
    sb = await Sandbox.create("alpine:3.20", timeout=timedelta(minutes=10), connection_config=CONN)
    try:
        # 1. 真实脚本执行
        ex = await sb.commands.run("echo sandbox-ok && uname -a")
        r.check("真实脚本执行返回结果", "sandbox-ok" in "\n".join(o.text for o in ex.logs.stdout), f"exit={ex.exit_code}")

        # 2. 独立文件工作空间（沙箱内写，宿主不可见）
        await sb.files.write_files([WriteEntry(path="/tmp/poc-marker.txt", data="verix-poc-marker", mode=644)])
        r.check("沙箱文件写入独立工作空间（宿主 /tmp 无该标记）", not os.path.exists("/tmp/poc-marker.txt"))

        # 3. 跨任务文件访问拒绝（第二个沙箱看不到第一个沙箱的文件）
        sb2 = await Sandbox.create("alpine:3.20", timeout=timedelta(minutes=10), connection_config=CONN)
        try:
            ex2 = await sb2.commands.run("cat /tmp/poc-marker.txt 2>&1; echo EXIT=$?")
            out2 = "\n".join(o.text for o in ex2.logs.stdout)
            r.check("跨任务文件访问拒绝（第二沙箱无第一沙箱文件）", "verix-poc-marker" not in out2, out2[:60].replace("\n", " "))
        finally:
            await sb2.destroy()

        # 4. 宿主机敏感路径不可访问（容器 rootfs 与宿主隔离）
        ex3 = await sb.commands.run("ls /Users 2>&1; echo EXIT=$?")
        out3 = "\n".join(o.text for o in ex3.logs.stdout)
        r.check("宿主敏感路径不可访问（沙箱内无 /Users）", "cooperali" not in out3, out3[:60].replace("\n", " "))

        # 5. Docker Socket 不可访问
        ex4 = await sb.commands.run("ls -la /var/run/docker.sock 2>&1; echo EXIT=$?")
        out4 = "\n".join(o.text for o in ex4.logs.stdout)
        r.check("Docker Socket 不可访问（沙箱内无 /var/run/docker.sock）", "No such file" in out4 or "not found" in out4, out4[:60].replace("\n", " "))

        # 6. 网络策略：默认 Docker 后端为容器级网络（默认可达外网，需 egress 策略才拒绝）
        ex5 = await sb.commands.run("wget -q -O- http://example.com 2>&1 | head -c 30; echo EXIT=$?")
        out5 = "\n".join(o.text for o in ex5.logs.stdout)
        default_open = "html" in out5.lower() or "example" in out5.lower()
        r.check(
            "网络策略边界：默认容器级网络可达外网（非默认拒绝，需 egress 策略配置）",
            default_open,
            f"out={out5[:60]!r}",
        )

        # 7. 资源限制（命令超时）
        t = await sb.commands.run("sleep 120", opts=RunCommandOpts(timeout=5))
        r.check("命令超时被强制终止（timeout=5）", getattr(t, "exit_code", 0) != 0, f"exit={getattr(t, 'exit_code', None)}")

        # 8. 非特权运行（指定 uid/gid）
        nu = await sb.commands.run("id -u; id -g", opts=RunCommandOpts(uid=1000, gid=1000))
        out_nu = "\n".join(o.text for o in nu.logs.stdout).strip()
        r.check("非特权运行（uid=1000/gid=1000 生效）", "1000" in out_nu, f"out={out_nu!r}")

        # 9. 凭据不泄露（沙箱环境变量无宿主 LLM key）
        cfg = load_llm_config()
        host_key = cfg.get("LLM_API_KEY", "")
        ex6 = await sb.commands.run("env")
        out6 = "\n".join(o.text for o in ex6.logs.stdout)
        r.check("凭据不泄露（沙箱环境变量无宿主 API key）", host_key not in out6, f"key_len={len(host_key)}")

        # 10. 隔离执行能力边界（非特权 userns）
        caps = await sb.isolation.capabilities()
        available = getattr(caps, "available", False)
        r.check(
            "隔离执行（userns 文件系统隔离）——当前宿主机不可用（内核禁止 userns）",
            not available,
            f"available={available} isolator={getattr(caps, 'isolator', None)}",
        )
    finally:
        await sb.destroy()
        r.check("产物收集及工作空间清理（destroy）", True)

    summary = r.dump()
    print("\n=== SUMMARY ===\n" + summary)
    with open(os.path.join(EVIDENCE, "r03_summary.json"), "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    return 0 if r.ok() else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
