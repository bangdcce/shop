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
    coupon_code: str | None = Field(default=None, max_length=20)
    # QA-practice: mã giảm giá (không bắt buộc). Dài hơn 20 ký tự → 422.


class QuoteIn(BaseModel):
    # POST /orders/quote: xem trước tiền (không tạo đơn, không trừ kho, không cần đăng nhập).
    items: list[CartItemIn] = Field(min_length=1)
    coupon_code: str | None = Field(default=None, max_length=20)


class QuoteOut(BaseModel):
    # Bảng tiền trả về cho giỏ hàng hiển thị trước khi đặt.
    subtotal: Decimal
    discount: Decimal
    shipping_fee: Decimal
    total: Decimal
    coupon_code: str | None


class StatusIn(BaseModel):
    # PATCH /orders/{id}/status (admin): trạng thái muốn chuyển tới.
    status: Literal["PAID", "SHIPPED", "DELIVERED", "CANCELLED"]
    # Chữ khác (vd "PENDING", "LOST") → 422. Chuyển sai thứ tự (vd PENDING → DELIVERED) → 409.


class OrderItemOut(BaseModel):
    product_id: int
    name: str
    unit_price: Decimal
    quantity: int


class OrderOut(BaseModel):
    # JSON trả về cho 1 đơn (kèm danh sách món).
    id: int
    user_email: str | None = None
    # Email người đặt: chỉ điền ở danh sách đơn của admin (GET /orders).
    subtotal: Decimal
    discount: Decimal
    shipping_fee: Decimal
    coupon_code: str | None
    total: Decimal
    payment_method: str
    status: str
    created_at: datetime
    items: list[OrderItemOut]
    pay_url: str | None = None
    # Chỗ để dành cho MoMo: link trang thanh toán MoMo. Đơn tiền mặt thì luôn None.
