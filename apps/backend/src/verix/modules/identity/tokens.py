import re
from datetime import datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from uuid import UUID, uuid4

import jwt

ACCESS_LIFETIME = timedelta(minutes=5)
SESSION_LIFETIME = timedelta(days=7)
ISSUER = "verix-identity"
AUDIENCE = "verix-api"


def new_refresh_token() -> str:
    return token_urlsafe(32)


def refresh_digest(token: str) -> str | None:
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        return None
    return sha256(token.encode("ascii")).hexdigest()


class AccessTokens:
    def __init__(self, key: bytes) -> None:
        self._key = key

    def issue(self, user_id: UUID, session_id: UUID, now: datetime, expires_at: datetime) -> str:
        return jwt.encode(  # pyright: ignore[reportUnknownMemberType]
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "sub": str(user_id),
                "sid": str(session_id),
                "jti": str(uuid4()),
                "iat": now,
                "exp": min(now + ACCESS_LIFETIME, expires_at),
                "kind": "access",
            },
            self._key,
            algorithm="HS256",
        )

    def read(self, token: str) -> tuple[UUID, UUID] | None:
        if len(token) > 2048:
            return None
        try:
            claims = jwt.decode(  # pyright: ignore[reportUnknownMemberType]
                token,
                self._key,
                algorithms=["HS256"],
                issuer=ISSUER,
                audience=AUDIENCE,
                options={
                    "require": ["iss", "aud", "sub", "sid", "jti", "iat", "exp", "kind"],
                    "strict_aud": True,
                },
            )
            sub: object = claims["sub"]
            sid: object = claims["sid"]
            if claims["kind"] == "access" and isinstance(sub, str) and isinstance(sid, str):
                return UUID(sub), UUID(sid)
        except (jwt.InvalidTokenError, ValueError):
            return None
        return None
