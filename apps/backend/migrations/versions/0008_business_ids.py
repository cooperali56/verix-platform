"""Assign stable business numbers and use UUID v7 for new business entities."""

import sqlalchemy as sa
from alembic import op

revision = "0008_business_ids"
down_revision = "0007_tasks"
branch_labels = None
depends_on = None

# Frozen registration for this revision. Prefixes and sequence identities are permanent.
ENTITIES = (
    ("identity_users", "USR", "created_at, id"),
    ("identity_roles", "ROL", "id"),
    ("task_runs", "RUN", "created_at, id"),
)


def upgrade() -> None:
    op.execute("""
        CREATE FUNCTION public.verix_next_business_number(prefix text, counter regclass)
        RETURNS text LANGUAGE sql VOLATILE SET search_path = pg_catalog AS $$
            SELECT prefix || '-' || lpad(value, greatest(6, length(value)), '0')
            FROM (SELECT nextval(counter)::text AS value) AS allocated
        $$
    """)
    op.execute("""
        CREATE FUNCTION public.verix_assign_business_number() RETURNS trigger
        LANGUAGE plpgsql SET search_path = pg_catalog AS $$
        BEGIN
            IF TG_OP = 'INSERT' THEN
                IF NEW.business_number IS NOT NULL THEN
                    RAISE EXCEPTION 'Business numbers are assigned by the database';
                END IF;
                NEW.business_number = public.verix_next_business_number(
                    TG_ARGV[0], TG_ARGV[1]::regclass
                );
            ELSIF NEW.business_number IS DISTINCT FROM OLD.business_number THEN
                RAISE EXCEPTION 'Business numbers are immutable';
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    for table, prefix, ordering in ENTITIES:
        sequence = f"{table}_business_number_seq"
        op.execute(f"CREATE SEQUENCE public.{sequence} AS bigint NO CYCLE")
        op.add_column(table, sa.Column("business_number", sa.String(23)))
        op.execute(f"""
            UPDATE public.{table} AS entity
            SET business_number = allocated.business_number
            FROM (
                SELECT id, public.verix_next_business_number('{prefix}', 'public.{sequence}')
                    AS business_number
                FROM (SELECT id FROM public.{table} ORDER BY {ordering}) AS ordered
            ) AS allocated
            WHERE entity.id = allocated.id
        """)
        op.alter_column(table, "business_number", nullable=False)
        op.create_unique_constraint(f"uq_{table}_business_number", table, ["business_number"])
        op.execute(f"ALTER SEQUENCE public.{sequence} OWNED BY public.{table}.business_number")
        op.alter_column(table, "id", server_default=sa.text("pg_catalog.uuidv7()"))
        op.execute(f"""
            CREATE TRIGGER verix_business_number
            BEFORE INSERT OR UPDATE OF business_number ON public.{table}
            FOR EACH ROW EXECUTE FUNCTION public.verix_assign_business_number(
                '{prefix}', 'public.{sequence}'
            )
        """)


def downgrade() -> None:
    # Dropping an allocated namespace would allow issued numbers to be reused.
    raise RuntimeError("Business number allocation is forward-only")
