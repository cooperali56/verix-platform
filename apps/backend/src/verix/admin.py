import argparse
import asyncio
import sys
from datetime import UTC, datetime
from getpass import getpass
from hmac import compare_digest

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import async_sessionmaker

from verix.core.config import DatabaseSettings
from verix.infrastructure.database import create_database_engine
from verix.modules.audit.registry import BOOTSTRAP
from verix.modules.audit.service import transaction_event
from verix.modules.identity.authorization import lock_rbac
from verix.modules.identity.credentials import PASSWORDS, normalize_username
from verix.modules.identity.models import Role, User, UserRole
from verix.modules.identity.permissions import SUPER_ADMIN


async def initialize_admin(config: DatabaseSettings, username: str, password_hash: str) -> bool:
    engine = create_database_engine(config)
    try:
        sessions = async_sessionmaker(engine)
        async with sessions.begin() as db:
            await lock_rbac(db)
            role_id = await db.scalar(
                select(Role.id).where(Role.name == SUPER_ADMIN, Role.builtin.is_(True))
            )
            if role_id is None:
                raise RuntimeError("Run Alembic migrations before initializing the administrator")
            if await db.scalar(
                select(UserRole.user_id).where(UserRole.role_id == role_id).limit(1)
            ):
                return False
            user = User(
                username=username,
                password_hash=password_hash,
                enabled=True,
                is_admin=True,
                created_at=datetime.now(UTC),
            )
            db.add(user)
            await db.flush()
            db.add(UserRole(user_id=user.id, role_id=role_id))
            transaction_event(db, BOOTSTRAP, resource_id=user.id)
    finally:
        await engine.dispose()
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description="Initialize VERIX's first local administrator.")
    parser.add_argument("--username", required=True)
    args = parser.parse_args()
    if not sys.stdin.isatty():
        raise SystemExit("An interactive terminal is required to enter the password safely.")
    try:
        username = normalize_username(args.username)
        config = DatabaseSettings.model_validate({})
    except ValidationError:
        raise SystemExit("Invalid database configuration.") from None
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
    try:
        password = getpass("Administrator password: ")
        confirmation = getpass("Confirm password: ")
    except (EOFError, KeyboardInterrupt):
        raise SystemExit("Administrator initialization cancelled.") from None
    if not 15 <= len(password) <= 1024 or not compare_digest(
        password.encode(), confirmation.encode()
    ):
        raise SystemExit("Passwords must match and contain 15–1024 characters.")
    try:
        created = asyncio.run(initialize_admin(config, username, PASSWORDS.hash(password)))
    except (SQLAlchemyError, RuntimeError):
        raise SystemExit(
            "Administrator initialization failed. Check the migration and username."
        ) from None
    if not created:
        raise SystemExit("An administrator already exists.")
    print("Administrator initialized.")


if __name__ == "__main__":
    main()
