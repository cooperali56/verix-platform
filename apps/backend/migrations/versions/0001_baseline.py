"""Establish the migration baseline before introducing application tables."""

revision = "0001_baseline"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    """The Alembic version table is the only initial database state."""


def downgrade() -> None:
    """The baseline has no application schema to remove."""
