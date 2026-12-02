import json
import logging

from pytest import MonkeyPatch, raises
from structlog.stdlib import get_logger

from verix.core.config import Settings
from verix.core.logging import configure_logging, redact_fields


def test_configuration_requires_valid_hosts_ports_and_credentials(
    monkeypatch: MonkeyPatch,
) -> None:
    monkeypatch.setenv("VERIX_DB_PORT", "70000")
    monkeypatch.setenv("POSTGRES_PASSWORD", "replace-me")
    with raises(ValueError) as error:
        Settings.model_validate({})
    assert "VERIX_DB_PORT" in str(error.value)
    assert "POSTGRES_PASSWORD" in str(error.value)
    assert "replace-me" not in str(error.value)


def test_configuration_loads_environment(config: Settings, monkeypatch: MonkeyPatch) -> None:
    for alias, value in config.model_dump(by_alias=False).items():
        field = Settings.model_fields[alias]
        if isinstance(field.validation_alias, str):
            getter = getattr(value, "get_secret_value", None)
            monkeypatch.setenv(field.validation_alias, str(getter() if callable(getter) else value))
    actual = Settings.model_validate({})
    assert actual.database_host == config.database_host
    assert actual.redis_password == config.redis_password
    assert actual.environment == "test"


def test_structured_redaction_covers_nested_values() -> None:
    event = {
        "event": "test_event",
        "request_id": "safe-id",
        "data": [{"api-key": "hidden", "Authorization": "hidden", "status": "ok"}],
        "password": "hidden",
        "exc_info": True,
    }
    masked = redact_fields(None, "info", event)
    assert masked["request_id"] == "safe-id"
    assert masked["data"] == [
        {"api-key": "[REDACTED]", "Authorization": "[REDACTED]", "status": "ok"}
    ]
    assert "hidden" not in repr(masked)
    assert "exc_info" not in masked


def test_production_json_omits_foreign_message_and_passwords(monkeypatch: MonkeyPatch) -> None:
    import io

    output = io.StringIO()
    monkeypatch.setattr("sys.stderr", output)
    original = logging.getLogger().handlers[:]
    try:
        configure_logging(production=True)
        get_logger("verix.test").info("safe_event", password="sensitive-data", status=200)
        logging.getLogger("driver").error("driver credentials were sensitive-data")
    finally:
        logging.getLogger().handlers = original
    rows = [json.loads(line) for line in output.getvalue().splitlines()]
    assert rows[0]["event"] == "safe_event"
    assert rows[0]["password"] == "[REDACTED]"
    assert rows[1]["event"] == "third_party_log"
    assert "sensitive-data" not in output.getvalue()
