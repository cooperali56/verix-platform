"""Introduce evaluation datasets, evaluators, experiments, results and quality gates."""

from typing import Any

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0017_ai_evaluation"
down_revision = "0016_ai_business_integration"
branch_labels = None
depends_on = None

BUSINESS_ENTITIES = (
    ("ai_eval_datasets", "DS"),
    ("ai_evaluators", "EVL"),
    ("ai_eval_experiments", "EXP"),
    ("ai_quality_policies", "QPL"),
)

PERMISSIONS = (
    "ai:eval:read",
    "ai:eval:write",
    "ai:eval:run",
    "ai:quality:read",
    "ai:quality:manage",
)


def _pk() -> sa.Column[Any]:
    return sa.Column("id", sa.Uuid(), server_default=sa.text("pg_catalog.uuidv7()"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "ai_eval_datasets",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(1000), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("project_id", "name", name="uq_ai_eval_datasets_project_name"),
    )
    op.create_index(
        "ix_ai_eval_datasets_project", "ai_eval_datasets", ["project_id", "updated_at", "id"]
    )

    op.create_table(
        "ai_eval_dataset_versions",
        _pk(),
        sa.Column("dataset_id", sa.Uuid(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("stage", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("notes", sa.String(1000), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["dataset_id"], ["ai_eval_datasets.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("dataset_id", "version", name="uq_ai_eval_dataset_versions"),
    )

    op.create_table(
        "ai_eval_samples",
        _pk(),
        sa.Column("dataset_version_id", sa.Uuid(), nullable=False),
        sa.Column("ordinal", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("input", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("reference_output", JSONB(), nullable=True),
        sa.Column("expected", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("category", sa.String(40), nullable=False, server_default="general"),
        sa.Column("tags", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("source", sa.String(40), nullable=False, server_default="manual"),
        sa.Column("source_run_id", sa.Uuid(), nullable=True),
        sa.Column("review_status", sa.String(20), nullable=False, server_default="approved"),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(
            ["dataset_version_id"], ["ai_eval_dataset_versions.id"], ondelete="CASCADE"
        ),
        sa.UniqueConstraint(
            "dataset_version_id", "ordinal", name="uq_ai_eval_samples_version_ordinal"
        ),
    )

    op.create_table(
        "ai_evaluators",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("type", sa.String(32), nullable=False),
        sa.Column("config", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("project_id", "name", name="uq_ai_evaluators_project_name"),
    )

    op.create_table(
        "ai_eval_experiments",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("capability_version", sa.Integer(), nullable=False),
        sa.Column("dataset_version_id", sa.Uuid(), nullable=False),
        sa.Column("evaluators", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("repetitions", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("concurrency", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("status", sa.String(20), nullable=False, server_default="queued"),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("summary", JSONB(), nullable=True),
        sa.Column("baseline_experiment_id", sa.Uuid(), nullable=True),
        sa.Column("error_code", sa.String(40), nullable=True),
        sa.Column("error_message", sa.String(2000), nullable=True),
        sa.Column("task_run_id", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
    )
    op.create_index(
        "ix_ai_eval_experiments_project",
        "ai_eval_experiments",
        ["project_id", "created_at", "id"],
    )
    op.create_index(
        "ix_ai_eval_experiments_status", "ai_eval_experiments", ["status", "created_at"]
    )

    op.create_table(
        "ai_eval_results",
        _pk(),
        sa.Column("experiment_id", sa.Uuid(), nullable=False),
        sa.Column("sample_id", sa.Uuid(), nullable=False),
        sa.Column("repetition", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("run_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("scores", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("reasons", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("output", JSONB(), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("usage", JSONB(), nullable=True),
        sa.Column("evaluator_snapshot", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["experiment_id"], ["ai_eval_experiments.id"], ondelete="CASCADE"),
    )
    op.create_index(
        "ix_ai_eval_results_experiment", "ai_eval_results", ["experiment_id", "sample_id"]
    )
    op.create_index("ix_ai_eval_results_run", "ai_eval_results", ["run_id"])

    op.create_table(
        "ai_quality_policies",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("min_pass_rate", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("required_evaluators", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("max_regression", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("require_human", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint(
            "project_id", "capability_id", name="uq_ai_quality_policies_capability"
        ),
    )

    op.create_table(
        "ai_quality_checks",
        _pk(),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("policy_version", sa.Integer(), nullable=False),
        sa.Column("experiment_id", sa.Uuid(), nullable=False),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("details", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("fingerprint", name="uq_ai_quality_checks_fingerprint"),
    )
    op.create_index(
        "ix_ai_quality_checks_capability", "ai_quality_checks", ["capability_id", "created_at"]
    )

    for table, prefix in BUSINESS_ENTITIES:
        sequence = f"{table}_business_number_seq"
        op.execute(f"CREATE SEQUENCE public.{sequence} AS bigint NO CYCLE")
        op.execute(f"ALTER SEQUENCE public.{sequence} OWNED BY public.{table}.business_number")
        op.execute(
            f"""
            CREATE TRIGGER verix_business_number
            BEFORE INSERT OR UPDATE OF business_number ON public.{table}
            FOR EACH ROW EXECUTE FUNCTION public.verix_assign_business_number(
                '{prefix}', 'public.{sequence}'
            )
            """
        )

    for code in PERMISSIONS:
        op.execute(
            sa.text(
                "INSERT INTO identity_permissions (code) VALUES (:code) "
                "ON CONFLICT (code) DO NOTHING"
            ).bindparams(code=code)
        )
        op.execute(
            sa.text(
                "INSERT INTO identity_role_permissions (role_id, permission_code) "
                "VALUES ('00000000-0000-0000-0000-000000000001'::uuid, :code) "
                "ON CONFLICT DO NOTHING"
            ).bindparams(code=code)
        )


def downgrade() -> None:
    for code in PERMISSIONS:
        op.execute(
            sa.text("DELETE FROM identity_role_permissions WHERE permission_code = :c").bindparams(
                c=code
            )
        )
        op.execute(sa.text("DELETE FROM identity_permissions WHERE code = :c").bindparams(c=code))
    for table in (
        "ai_quality_checks",
        "ai_quality_policies",
        "ai_eval_results",
        "ai_eval_experiments",
        "ai_evaluators",
        "ai_eval_samples",
        "ai_eval_dataset_versions",
        "ai_eval_datasets",
    ):
        op.drop_table(table)
    for table, _ in BUSINESS_ENTITIES:
        op.execute(f"DROP SEQUENCE IF EXISTS public.{table}_business_number_seq")
