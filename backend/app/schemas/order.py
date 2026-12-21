# JSON vào/ra của các đường dẫn /orders (SHOP-030).
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class CartItemIn(BaseModel):
    # Một dòng giỏ hàng frontend gửi lên: CHỈ có id món và số lượng.
    # KHÔNG có giá: nếu nhận giá từ frontend, khách mở F12 sửa giá thành 0.01 là mua rẻ.
    product_id: int
    quantity: int = Field(ge=1, le=99)
    # 1..99 cái mỗi món. 0 hoặc 100 → 422 (giá trị biên).


class OrderIn(BaseModel):
    # JSON gửi lên khi bấm "Đặt hàng": {"items":[{"product_id":1,"quantity":2}], "payment_method":"cash"}
    items: list[CartItemIn] = Field(min_length=1)
    # Giỏ rỗng → 422.
    payment_method: Literal["cash", "momo"]
    # Literal: chỉ nhận đúng 2 chữ này. "visa" → 422.


class OrderItemOut(BaseModel):
    product_id: int
    name: str
    unit_price: Decimal
    quantity: int


class OrderOut(BaseModel):
    # JSON trả về cho 1 đơn (kèm danh sách món).
    id: int
    total: Decimal
    payment_method: str
    status: str
    created_at: datetime
    items: list[OrderItemOut]
    pay_url: str | None = None
    # Chỗ để dành cho MoMo: link trang thanh toán MoMo. Đơn tiền mặt thì luôn None.
