from datetime import UTC, datetime
from typing import Final
from uuid import UUID

import structlog
from pydantic import ValidationError
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.modules.audit.public import CONFIG, transaction_event

from .models import ConfigChange, ConfigState
from .registry import REGISTRY, ConfigKey, Configuration, Group, PublicDefaults, Value, defaults

log = structlog.stdlib.get_logger(__name__)
CACHE_PREFIX: Final = "system:configuration:public:v1:"
CACHE_TTL: Final = 300


class StaleVersion(Exception):
    pass


class ConfirmationRequired(Exception):
    pass


def _effective(state: ConfigState) -> dict[ConfigKey, Value]:
    values = defaults()
    for key, entry in REGISTRY.items():
        if key in state.overrides:
            values[key] = entry.validator.validate_python(state.overrides[key], strict=True)
    return values


class ConfigurationService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession], redis: Redis) -> None:
        self._sessions = sessions
        self._redis = redis

    @staticmethod
    async def _state(db: AsyncSession, *, write: bool = False) -> ConfigState:
        row = await db.get(ConfigState, 1, with_for_update=write)
        if row is None:
            raise RuntimeError("System configuration migration is required")
        return row

    async def read(self) -> Configuration:
        async with self._sessions() as db:
            state = await self._state(db)
            return self._describe(state)

    async def login_attempts(self) -> int:
        async with self._sessions() as db:
            state = await self._state(db)
            value = _effective(state)[ConfigKey.LOGIN_ATTEMPTS]
            if type(value) is not int:
                raise RuntimeError("Invalid login attempt ceiling")
            return value

    async def public_defaults(self) -> PublicDefaults:
        async with self._sessions() as db:
            version = await db.scalar(select(ConfigState.version).where(ConfigState.id == 1))
            if version is None:
                raise RuntimeError("System configuration migration is required")
            cached = await self._cached(version)
            if cached is not None:
                return cached
            state = await self._state(db)
            values = _effective(state)
            public = PublicDefaults.model_validate(
                {
                    "version": state.version,
                    **{
                        key: values[key]
                        for key, entry in REGISTRY.items()
                        if entry.definition.group != Group.SECURITY
                    },
                }
            )
        try:
            await self._redis.set(
                f"{CACHE_PREFIX}{public.version}", public.model_dump_json(), ex=CACHE_TTL
            )
        except RedisError:
            log.warning("configuration_cache_unavailable")
        return public

    async def _cached(self, version: int) -> PublicDefaults | None:
        try:
            result = await self._redis.get(f"{CACHE_PREFIX}{version}")
            if result is not None:
                payload = PublicDefaults.model_validate_json(result)
                if payload.version == version:
                    return payload
        except (RedisError, ValidationError):
            log.warning("configuration_cache_read_failed")
        return None

    async def update(
        self,
        db: AsyncSession,
        actor_id: UUID,
        request_id: str,
        version: int,
        changes: dict[ConfigKey, Value | None],
        confirmed: bool,
    ) -> Configuration:
        state = await self._state(db, write=True)
        if state.version != version:
            raise StaleVersion
        before = _effective(state)
        overrides = state.overrides.copy()
        for key, value in changes.items():
            if value is None:
                overrides.pop(key, None)
            else:
                overrides[key] = REGISTRY[key].validator.validate_python(value, strict=True)

        previous = state.overrides
        state.overrides = overrides
        after = _effective(state)
        changed = {key for key in changes if before[key] != after[key]}
        if (
            any(REGISTRY[key].definition.group == Group.SECURITY for key in changed)
            and not confirmed
        ):
            raise ConfirmationRequired
        if overrides != previous:
            state.version += 1
            db.add(
                ConfigChange(
                    version=state.version,
                    actor_id=actor_id,
                    request_id=request_id,
                    changed_at=datetime.now(UTC),
                    before={key: before[key] for key in changed},
                    after={key: after[key] for key in changed},
                )
            )
        transaction_event(
            db,
            CONFIG,
            actor_id=actor_id,
            resource_id=state.version,
            before={key: before[key] for key in changed},
            after={key: after[key] for key in changed},
        )
        return self._describe(state)

    async def invalidate(self, old_version: int, current_version: int) -> None:
        if old_version == current_version:
            return
        try:
            await self._redis.delete(f"{CACHE_PREFIX}{old_version}")
        except RedisError:
            log.warning("configuration_cache_invalidation_failed", version=old_version)

    @staticmethod
    def _describe(state: ConfigState) -> Configuration:
        return Configuration(
            version=state.version,
            values=_effective(state),
            definitions={key: entry.definition for key, entry in REGISTRY.items()},
        )
