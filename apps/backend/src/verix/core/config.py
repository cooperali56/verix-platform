import re
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, AnyHttpUrl, Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _validate_password(value: SecretStr) -> SecretStr:
    if value.get_secret_value() in ("", "replace-me"):
        raise ValueError("A local example password or an empty password is invalid")
    return value


Port = Annotated[int, Field(ge=1, le=65535)]
Host = Annotated[str, Field(min_length=1)]
Password = Annotated[SecretStr, AfterValidator(_validate_password)]


class DatabaseSettings(BaseSettings):
    model_config = SettingsConfigDict(hide_input_in_errors=True, validate_by_name=True)
    database_host: Host = Field(validation_alias="VERIX_DB_HOST")
    database_port: Port = Field(default=5432, validation_alias="VERIX_DB_PORT")
    database_name: Host = Field(validation_alias="POSTGRES_DB")
    database_user: Host = Field(validation_alias="POSTGRES_USER")
    database_password: Password = Field(validation_alias="POSTGRES_PASSWORD")
    database_pool_size: int = Field(default=5, ge=1, le=50, validation_alias="VERIX_DB_POOL_SIZE")
    database_max_overflow: int = Field(
        default=5, ge=0, le=50, validation_alias="VERIX_DB_MAX_OVERFLOW"
    )
    dependency_timeout: int = Field(
        default=2, ge=1, le=30, validation_alias="VERIX_DEPENDENCY_TIMEOUT"
    )


class InfrastructureSettings(DatabaseSettings):
    redis_host: Host = Field(validation_alias="VERIX_REDIS_HOST")
    redis_port: Port = Field(default=6379, validation_alias="VERIX_REDIS_PORT")
    redis_password: Password = Field(validation_alias="REDIS_PASSWORD")
    rabbitmq_host: Host = Field(validation_alias="VERIX_AMQP_HOST")
    rabbitmq_port: Port = Field(default=5672, validation_alias="VERIX_AMQP_PORT")
    rabbitmq_user: Host = Field(validation_alias="RABBITMQ_DEFAULT_USER")
    rabbitmq_password: Password = Field(validation_alias="RABBITMQ_DEFAULT_PASS")
    rabbitmq_vhost: str = Field(default="/", validation_alias="VERIX_AMQP_VHOST")
    http_timeout: float = Field(default=5, gt=0, le=60, validation_alias="VERIX_HTTP_TIMEOUT")


class Settings(InfrastructureSettings):
    environment: Literal["development", "test", "production"] = Field(
        default="development", validation_alias="VERIX_ENV"
    )
    listen_host: Host = Field(default="127.0.0.1", validation_alias="VERIX_LISTEN_HOST")
    trusted_proxies: str = Field(default="", validation_alias="VERIX_TRUSTED_PROXIES")
    listen_port: Port = Field(default=8000, validation_alias="VERIX_LISTEN_PORT")
    auth_signing_key: SecretStr = Field(validation_alias="VERIX_AUTH_SIGNING_KEY")
    auth_origin: str = Field(validation_alias="VERIX_AUTH_ORIGIN")

    @model_validator(mode="after")
    def validate_identity(self) -> Self:
        if not re.fullmatch(r"[0-9a-fA-F]{64}", self.auth_signing_key.get_secret_value()):
            raise ValueError("VERIX_AUTH_SIGNING_KEY must contain 32 random bytes in hex")
        origin = AnyHttpUrl(self.auth_origin)
        if str(origin) != self.auth_origin + "/" or origin.username or origin.password:
            raise ValueError("VERIX_AUTH_ORIGIN must be a canonical browser origin")
        if origin.scheme == "http" and (
            self.environment == "production"
            or origin.host not in {"127.0.0.1", "localhost", "[::1]"}
        ):
            raise ValueError("HTTP authentication is limited to loopback development")
        return self
