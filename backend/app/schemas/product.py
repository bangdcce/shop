# JSON vào của các đường dẫn /products.
# (JSON ra vẫn là chính bảng Product: bảng này không có cột bí mật nào nên trả thẳng được.)
from decimal import Decimal

from pydantic import BaseModel, Field


class ProductIn(BaseModel):
    # JSON admin gửi lên khi POST /products. Không có id: id do database đánh, khách không được tự đặt.
    name: str = Field(min_length=1, max_length=100)
    # Không được rỗng, tối đa 100 ký tự.
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    # Giá > 0, tối đa 2 số lẻ. Gửi 1.999 → 422.
    stock: int = Field(ge=0)
    # Kho >= 0. Gửi -1 → 422.
