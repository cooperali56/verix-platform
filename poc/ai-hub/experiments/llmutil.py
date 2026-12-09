"""LLM 配置加载：从环境变量或 gitignored 的 .env.llm 读取，不硬编码凭据。"""
from __future__ import annotations

import os


def load_llm_config() -> dict[str, str]:
    env_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".env.llm")
    config = {
        "LLM_BASE_URL": os.environ.get("LLM_BASE_URL"),
        "LLM_API_KEY": os.environ.get("LLM_API_KEY"),
        "LLM_MODEL": os.environ.get("LLM_MODEL"),
    }
    if os.path.exists(env_file):
        for line in open(env_file, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip()
            if k in config and config[k] is None:
                config[k] = v
    return config


def make_model():
    """构造 agno OpenAI 兼容模型（DeepSeek 端点）。"""
    from agno.models.openai import OpenAIChat

    cfg = load_llm_config()
    assert cfg["LLM_BASE_URL"] and cfg["LLM_API_KEY"] and cfg["LLM_MODEL"], "LLM 配置缺失"
    return OpenAIChat(id=cfg["LLM_MODEL"], base_url=cfg["LLM_BASE_URL"], api_key=cfg["LLM_API_KEY"])


def model_label() -> str:
    cfg = load_llm_config()
    return f"{cfg['LLM_MODEL']} @ {cfg['LLM_BASE_URL']}"
