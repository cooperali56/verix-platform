"""Add human review fields on evaluation results and the review permission."""

import sqlalchemy as sa
from alembic import op

revision = "0018_ai_human_review"
down_revision = "0017_ai_evaluation"
branch_labels = None
depends_on = None

PERMISSION = "ai:eval:review"


def upgrade() -> None:
    op.add_column("ai_eval_results", sa.Column("human_verdict", sa.String(20), nullable=True))
    op.add_column("ai_eval_results", sa.Column("human_score", sa.Integer(), nullable=True))
    op.add_column("ai_eval_results", sa.Column("human_reason", sa.String(1000), nullable=True))
    op.add_column("ai_eval_results", sa.Column("reviewed_by", sa.Uuid(), nullable=True))
    op.add_column(
        "ai_eval_results", sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.execute(
        sa.text(
            "INSERT INTO identity_permissions (code) VALUES (:code) ON CONFLICT (code) DO NOTHING"
        ).bindparams(code=PERMISSION)
    )
    op.execute(
        sa.text(
            "INSERT INTO identity_role_permissions (role_id, permission_code) "
            "VALUES ('00000000-0000-0000-0000-000000000001'::uuid, :code) "
            "ON CONFLICT DO NOTHING"
        ).bindparams(code=PERMISSION)
    )


def downgrade() -> None:
    op.execute(
        sa.text("DELETE FROM identity_role_permissions WHERE permission_code = :c").bindparams(
            c=PERMISSION
        )
    )
    op.execute(sa.text("DELETE FROM identity_permissions WHERE code = :c").bindparams(c=PERMISSION))
    for column in ("reviewed_at", "reviewed_by", "human_reason", "human_score", "human_verdict"):
        op.drop_column("ai_eval_results", column)
