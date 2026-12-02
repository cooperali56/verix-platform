"""Verify the business ID migration against a separate disposable PostgreSQL database."""

import asyncio
import os
from uuid import UUID, uuid4

from sqlalchemy import text

from verix.core.config import DatabaseSettings
from verix.infrastructure.database import create_database_engine


async def main() -> None:
    engine = create_database_engine(DatabaseSettings.model_validate({}))
    legacy = UUID("19b5c301-a4ee-4e69-8ed6-bef10bb2f4a0")
    try:
        if os.environ["VERIX_ID_PROBE_PHASE"] == "seed":
            async with engine.begin() as db:
                await db.execute(
                    text("""
                        INSERT INTO identity_users (id, username, enabled, is_admin, created_at)
                        VALUES (:id, 'legacy-id-probe', true, true, now())
                    """),
                    {"id": legacy},
                )
                await db.execute(
                    text("""
                        INSERT INTO identity_user_roles (user_id, role_id)
                        VALUES (:id, '00000000-0000-0000-0000-000000000001')
                    """),
                    {"id": legacy},
                )
            return

        if os.environ["VERIX_ID_PROBE_PHASE"] == "restart":
            async with engine.begin() as db:
                number = await db.scalar(
                    text("""
                    INSERT INTO identity_roles (name, builtin)
                    VALUES ('post-restart probe', false) RETURNING business_number
                """)
                )
                assert isinstance(number, str) and number.startswith("ROL-")
                maximum = await db.scalar(
                    text("""
                    SELECT max(substring(business_number from 5)::bigint)
                    FROM identity_roles WHERE name <> 'post-restart probe'
                """)
                )
                assert isinstance(maximum, int) and int(number[4:]) > maximum
            print("Business ID restart probe passed.")
            return

        async with engine.connect() as db:
            old = (
                await db.execute(
                    text("""
                        SELECT u.id, u.business_number, r.business_number
                        FROM identity_users u
                        JOIN identity_user_roles ur ON ur.user_id = u.id
                        JOIN identity_roles r ON r.id = ur.role_id WHERE u.id = :id
                    """),
                    {"id": legacy},
                )
            ).one()
            assert tuple(old) == (legacy, "USR-000001", "ROL-000001")

        async def allocate() -> str:
            async with engine.begin() as db:
                row = (
                    await db.execute(
                        text("""
                            INSERT INTO identity_roles (name, builtin)
                            VALUES (:name, false) RETURNING id, business_number
                        """),
                        {"name": f"probe-{uuid4()}"},
                    )
                ).one()
                assert isinstance(row.id, UUID) and row.id.version == 7
                return str(row.business_number)

        issued = await asyncio.gather(*(allocate() for _ in range(24)))
        assert len(set(issued)) == 24

        async with engine.connect() as db:
            discarded = await db.scalar(
                text("""
                INSERT INTO identity_roles (name, builtin)
                VALUES ('rollback probe', false) RETURNING business_number
            """)
            )
            await db.rollback()
        assert discarded not in issued and await allocate() != discarded
        print("Business ID probe passed: UUID and FK, UUID v7, concurrency and rollback.")
    finally:
        await engine.dispose()


asyncio.run(main())
