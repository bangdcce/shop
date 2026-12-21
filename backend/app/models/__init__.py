# =====================================================================================
# TẦNG MODEL (Entity): mỗi file = MỘT nhóm bảng trong database.
#   product.py → bảng product      user.py → bảng user      order.py → bảng orders + order_items
#
# Chỉ class `...(SQLModel, table=True)` nằm ở đây. JSON đi qua mạng (DTO) nằm ở app/schemas/.
# (Java: package entity, mỗi @Entity một file.)
#
# Vì sao vẫn có file __init__.py này:
#   1. Code cũ viết `from app.models import Product` vẫn chạy (file này gom lại cho tiện).
#   2. Alembic (migrations/env.py) chạy `from app import models` → Python chạy file này →
#      import ĐỦ mọi bảng → Alembic thấy hết bảng khi so sánh với database.
#      Quên thêm bảng mới vào đây thì `alembic revision --autogenerate` sẽ KHÔNG thấy bảng đó.
# =====================================================================================

from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User

__all__ = ["Order", "OrderItem", "Product", "User"]
# __all__: danh sách tên file này "công khai". Ruff cũng nhờ nó biết các import trên là cố ý.
