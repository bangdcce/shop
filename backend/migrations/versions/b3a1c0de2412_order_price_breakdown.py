"""order price breakdown (QA-practice): subtotal, discount, shipping_fee, coupon_code

Revision ID: b3a1c0de2412
Revises: 8fa8f891a1fc
Create Date: 2026-12-24 17:00:00

"""
from collections.abc import Sequence

import sqlalchemy as sa
import sqlmodel
from alembic import op

revision: str = "b3a1c0de2412"
down_revision: str | Sequence[str] | None = "8fa8f891a1fc"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    money = sa.Numeric(precision=12, scale=2)
    op.add_column("orders", sa.Column("subtotal", money, nullable=False, server_default="0"))
    op.add_column("orders", sa.Column("discount", money, nullable=False, server_default="0"))
    op.add_column("orders", sa.Column("shipping_fee", money, nullable=False, server_default="0"))
    # server_default="0": các đơn CŨ đã có trong bảng cũng phải có giá trị (cột NOT NULL).
    op.add_column(
        "orders",
        sa.Column("coupon_code", sqlmodel.sql.sqltypes.AutoString(length=20), nullable=True),
    )
    op.execute("UPDATE orders SET subtotal = total")
    # Đơn cũ: chưa có giảm giá / ship, nên tạm tính = tổng.


def downgrade() -> None:
    op.drop_column("orders", "coupon_code")
    op.drop_column("orders", "shipping_fee")
    op.drop_column("orders", "discount")
    op.drop_column("orders", "subtotal")
