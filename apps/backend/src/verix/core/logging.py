import logging
from collections.abc import Mapping
from typing import cast

import structlog
from structlog.typing import EventDict, WrappedLogger

_REDACTED = "[REDACTED]"
_SECRET_FIELDS = (
    "authorization",
    "cookie",
    "password",
    "passwd",
    "token",
    "secret",
    "signingkey",
    "apikey",
    "credential",
    "dsn",
    "connectionurl",
    "body",
)


def _redact(value: object) -> object:
    if isinstance(value, Mapping):
        output: dict[object, object] = {}
        for key, item in cast(Mapping[object, object], value).items():
            normalized = "".join(char for char in str(key).lower() if char.isalnum())
            output[key] = (
                _REDACTED if any(field in normalized for field in _SECRET_FIELDS) else _redact(item)
            )
        return output
    if isinstance(value, (list, tuple)):
        return [_redact(item) for item in cast(list[object] | tuple[object, ...], value)]
    return value


def redact_fields(logger: WrappedLogger, method: str, event: EventDict) -> EventDict:
    event.pop("exc_info", None)
    event.pop("stack_info", None)
    return cast(EventDict, _redact(event))


def _safe_foreign_event(logger: WrappedLogger, method: str, event: EventDict) -> EventDict:
    # Driver and framework log messages can embed URLs, credentials and stack traces.
    record: object = event.get("_record")
    if isinstance(record, logging.LogRecord):
        event["event"] = "third_party_log"
        event["logger"] = record.name
    return event


def configure_logging(*, production: bool) -> None:
    metadata = [
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso", utc=True),
    ]
    renderer = (
        structlog.processors.JSONRenderer()
        if production
        else structlog.dev.ConsoleRenderer(colors=False)
    )
    formatter = structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=[_safe_foreign_event, *metadata],
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            redact_fields,
            renderer,
        ],
    )
    handler = logging.StreamHandler()
    handler.setFormatter(formatter)
    logging.basicConfig(level=logging.INFO, handlers=[handler], force=True)
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            *metadata,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
    )
