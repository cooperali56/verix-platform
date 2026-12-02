import uvicorn
from pydantic import ValidationError

from verix.core.config import Settings
from verix.core.logging import configure_logging
from verix.main import create_app


def main() -> None:
    try:
        settings = Settings.model_validate({})
    except ValidationError as exc:
        fields = ", ".join(
            ".".join(map(str, error["loc"])) or "environment/authentication configuration"
            for error in exc.errors(include_input=False)
        )
        raise SystemExit(f"Invalid backend configuration fields: {fields}") from None
    configure_logging(production=settings.environment == "production")
    uvicorn.run(
        create_app(settings),
        host=settings.listen_host,
        port=settings.listen_port,
        access_log=False,
        forwarded_allow_ips=settings.trusted_proxies,
        timeout_graceful_shutdown=5,
        log_config=None,
    )


if __name__ == "__main__":
    main()
