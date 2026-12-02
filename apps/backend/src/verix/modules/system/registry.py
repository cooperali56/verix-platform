from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StrictInt, StringConstraints, TypeAdapter

Theme = Literal["light", "dark", "system"]
Locale = Literal["zh-CN", "en-US"]
Density = Literal["auto", "compact", "standard", "comfortable"]
Value = str | int
MAX_LOGIN_ATTEMPTS = 5


class Group(StrEnum):
    PLATFORM = "platform"
    SECURITY = "security"
    DEFAULTS = "defaults"


class ConfigKey(StrEnum):
    NAME = "platform_name"
    LOGIN_ATTEMPTS = "login_attempts"
    THEME = "default_theme"
    LOCALE = "default_locale"
    DENSITY = "default_density"


class Definition(BaseModel):
    group: Group
    default: Value
    kind: Literal["text", "integer", "choice"]
    choices: tuple[str, ...] = ()
    min_value: int | None = None
    max_value: int | None = None
    max_length: int | None = None


class RegisteredSetting:
    def __init__(self, definition: Definition, validator: TypeAdapter[Value]) -> None:
        self.definition = definition
        self.validator = validator


REGISTRY: dict[ConfigKey, RegisteredSetting] = {
    ConfigKey.NAME: RegisteredSetting(
        Definition(group=Group.PLATFORM, default="VERIX", kind="text", max_length=48),
        TypeAdapter(
            Annotated[
                str,
                StringConstraints(
                    strip_whitespace=True,
                    min_length=1,
                    max_length=48,
                    pattern=r"^[^\p{Cc}\p{Cf}]+$",
                ),
            ]
        ),
    ),
    ConfigKey.LOGIN_ATTEMPTS: RegisteredSetting(
        Definition(
            group=Group.SECURITY,
            default=MAX_LOGIN_ATTEMPTS,
            kind="integer",
            min_value=1,
            max_value=MAX_LOGIN_ATTEMPTS,
        ),
        TypeAdapter(Annotated[StrictInt, Field(ge=1, le=MAX_LOGIN_ATTEMPTS)]),
    ),
    ConfigKey.THEME: RegisteredSetting(
        Definition(
            group=Group.DEFAULTS,
            default="system",
            kind="choice",
            choices=("light", "dark", "system"),
        ),
        TypeAdapter(Theme),
    ),
    ConfigKey.LOCALE: RegisteredSetting(
        Definition(
            group=Group.DEFAULTS, default="zh-CN", kind="choice", choices=("zh-CN", "en-US")
        ),
        TypeAdapter(Locale),
    ),
    ConfigKey.DENSITY: RegisteredSetting(
        Definition(
            group=Group.DEFAULTS,
            default="auto",
            kind="choice",
            choices=("auto", "compact", "standard", "comfortable"),
        ),
        TypeAdapter(Density),
    ),
}


class PublicDefaults(BaseModel):
    version: int
    platform_name: str
    default_theme: Theme
    default_locale: Locale
    default_density: Density


class Configuration(BaseModel):
    version: int
    values: dict[ConfigKey, Value]
    definitions: dict[ConfigKey, Definition]


def defaults() -> dict[ConfigKey, Value]:
    return {key: entry.definition.default for key, entry in REGISTRY.items()}
