from secrets import token_hex

import pytest

from verix.core.config import Settings


@pytest.fixture
def config() -> Settings:
    return Settings.model_validate(
        {
            "VERIX_DB_HOST": "postgres.invalid",
            "POSTGRES_DB": "verix_test",
            "POSTGRES_USER": "verix_test",
            "POSTGRES_PASSWORD": "test-only-db",
            "VERIX_REDIS_HOST": "redis.invalid",
            "REDIS_PASSWORD": "test-only-redis",
            "VERIX_AMQP_HOST": "amqp.invalid",
            "RABBITMQ_DEFAULT_USER": "verix_test",
            "RABBITMQ_DEFAULT_PASS": "test-only-amqp",
            "VERIX_ENV": "test",
            "VERIX_AUTH_SIGNING_KEY": token_hex(32),
            "VERIX_AUTH_ORIGIN": "http://127.0.0.1:18087",
        }
    )
