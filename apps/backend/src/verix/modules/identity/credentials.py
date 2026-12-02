import re
from secrets import token_urlsafe
from typing import Final

from anyio import CapacityLimiter, to_thread
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

PASSWORDS: Final = PasswordHash((Argon2Hasher(),))
USERNAME_PATTERN = r"[a-z0-9][a-z0-9._-]{2,63}"


def normalize_username(value: str) -> str:
    normalized = value.strip().lower()
    if not value.isascii() or not re.fullmatch(USERNAME_PATTERN, normalized):
        raise ValueError(
            "Username must contain 3–64 ASCII letters, digits, dots, hyphens or underscores"
        )
    return normalized


class LocalPasswords:
    def __init__(self) -> None:
        self._limiter = CapacityLimiter(2)
        self._dummy_hash = PASSWORDS.hash(token_urlsafe(32))

    async def verify(self, password: str, stored_hash: str | None) -> tuple[bool, str | None]:
        valid, upgraded = await to_thread.run_sync(
            PASSWORDS.verify_and_update,
            password,
            stored_hash or self._dummy_hash,
            limiter=self._limiter,
        )
        return valid and stored_hash is not None, upgraded

    async def hash(self, password: str) -> str:
        return await to_thread.run_sync(PASSWORDS.hash, password, limiter=self._limiter)
