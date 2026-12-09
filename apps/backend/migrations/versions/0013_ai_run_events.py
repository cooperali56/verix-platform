"""Add persisted AI Run events for SSE delivery and replay.

RunStatus 增加 cancel_requested 属应用层枚举扩展；status 列在 0012 中无 CHECK 约束，
因此本迁移只需新增事件表。
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0013_ai_run_events"
down_revision = "0012_ai_hub"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ai_run_events",
        sa.Column("id", sa.Uuid(), server_default=sa.text("pg_catalog.uuidv7()"), nullable=False),
        sa.Column("run_id", sa.Uuid(), nullable=False),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(40), nullable=False),
        sa.Column("data", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["run_id"], ["ai_runs.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("run_id", "seq", name="uq_ai_run_events_run_seq"),
    )
    op.create_index("ix_ai_run_events_run", "ai_run_events", ["run_id", "seq"])


def downgrade() -> None:
    op.drop_index("ix_ai_run_events_run", table_name="ai_run_events")
    op.drop_table("ai_run_events")
