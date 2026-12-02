from typing import Annotated
from uuid import UUID

from sqlalchemy import FetchedValue, MetaData, String, text
from sqlalchemy.orm import DeclarativeBase, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(column_0_label)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
            "pk": "pk_%(table_name)s",
        }
    )


# These types match the PostgreSQL defaults and trigger in the business ID migration.
EntityID = Annotated[
    UUID, mapped_column(primary_key=True, server_default=text("pg_catalog.uuidv7()"))
]
BusinessNumber = Annotated[
    str, mapped_column(String(23), unique=True, server_default=FetchedValue())
]
