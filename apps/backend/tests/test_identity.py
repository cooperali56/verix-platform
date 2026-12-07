from datetime import UTC, datetime, timedelta
from secrets import token_bytes
from types import SimpleNamespace
from typing import cast
from unittest.mock import AsyncMock, Mock
from uuid import UUID, uuid4

from pytest import mark, raises
from sqlalchemy.ext.asyncio import AsyncSession

from verix.core.config import Settings
from verix.modules.identity.authorization import access_for
from verix.modules.identity.credentials import normalize_username
from verix.modules.identity.permissions import Permission
from verix.modules.identity.tokens import AccessTokens, new_refresh_token, refresh_digest


def test_identity_requires_a_key_and_a_canonical_secure_production_origin(config: Settings) -> None:
    data = config.model_dump()
    for changes in (
        {"environment": "production"},
        {"auth_origin": "https://verix.example/path"},
        {"auth_origin": "https://login@verix.example"},
        {"auth_origin": "http://verix.example"},
        {"auth_signing_key": "bad-key"},
    ):
        with raises(ValueError):
            Settings.model_validate({**data, **changes})
    secure = Settings.model_validate(
        {
            **data,
            "environment": "production",
            "auth_origin": "https://verix.example",
        }
    )
    assert secure.auth_origin == "https://verix.example"


def test_normalizes_only_supported_usernames() -> None:
    assert normalize_username("   Operator.One  ") == "operator.one"
    for rejected in ("ab", "éxyz", ".operator", "operator name"):
        with raises(ValueError):
            normalize_username(rejected)


def test_access_tokens_are_scoped_to_the_key_and_expiry() -> None:
    tokens = AccessTokens(token_bytes(32))
    now = datetime.now(UTC)
    user, session = uuid4(), uuid4()
    valid = tokens.issue(user, session, now, now + timedelta(minutes=1))
    assert tokens.read(valid) == (user, session)
    assert AccessTokens(token_bytes(32)).read(valid) is None
    expired = tokens.issue(user, session, now - timedelta(minutes=5), now)
    assert tokens.read(expired) is None
    assert tokens.read("malformed") is None
    assert tokens.read("x" * 2049) is None


def test_refresh_tokens_are_random_and_digestible() -> None:
    first, second = new_refresh_token(), new_refresh_token()
    first_digest = refresh_digest(first)
    assert first_digest is not None and len(first_digest) == 64
    assert first_digest != refresh_digest(second)
    assert refresh_digest("malformed") is None


@mark.asyncio
async def test_frontend_asset_access_requires_an_explicit_role_grant() -> None:
    user_id = UUID(int=42)
    for grants, expected in (
        ([("super-admin", True, "frontend_asset:read")], True),
        ([("system-viewer", True, "system:read")], False),
        ([("role-admin", True, "role:read")], False),
    ):
        db = SimpleNamespace(
            execute=AsyncMock(return_value=SimpleNamespace(all=Mock(return_value=grants)))
        )
        access = await access_for(cast(AsyncSession, db), user_id)
        assert access.allows(Permission.FRONTEND_ASSET_READ) is expected


def test_rbac_permission_metadata_covers_the_catalog() -> None:
    from verix.modules.identity.permissions import PERMISSION_BY_CODE, Permission

    assert set(PERMISSION_BY_CODE) == set(Permission)
    assert PERMISSION_BY_CODE[Permission.ROLE_READ].name == "查看角色"
    assert PERMISSION_BY_CODE[Permission.PERMISSION_READ].module == "用户与权限"
