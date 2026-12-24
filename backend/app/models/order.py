# =====================================================================================
# SHOP-030: bảng ĐƠN HÀNG. Nền để sau này cắm MoMo vào.
#
# Vì sao cần 2 bảng (orders + order_items) chứ không 1?
#   1 đơn có NHIỀU món. Bảng orders giữ thông tin chung (ai đặt, tổng tiền, trạng thái),
#   bảng order_items giữ từng dòng (món nào, giá lúc mua, số lượng). Quan hệ 1 - nhiều.
#
# Trạng thái đơn (status) đi theo đường:
#   cash : PENDING (chờ giao, thu tiền khi giao)  ──admin xác nhận đã thu──▶ PAID
#   momo : PENDING (chờ khách trả trên MoMo)      ──IPN thành công──▶ PAID | ──IPN thất bại──▶ FAILED
#   Cột payment_method cho biết đơn trả bằng gì, để code IPN MoMo chỉ đụng đơn "momo".
#
# QA-practice (24/12): thêm luồng giao hàng + huỷ, luật chuyển trạng thái ở
#   services/order_service.py (TRANSITIONS) và docs/qa-practice-spec.md mục 4:
#   PENDING → PAID → SHIPPED → DELIVERED;  PENDING/PAID → CANCELLED (huỷ thì trả hàng về kho).
#   Thêm 4 cột tiền: subtotal, discount, shipping_fee, coupon_code (mã giảm giá, mục 3 của spec).
# =====================================================================================
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import DateTime
from sqlmodel import Field, SQLModel


class Order(SQLModel, table=True):
    __tablename__ = "orders"
    # Đặt tên bảng "orders" (số nhiều). Tên mặc định sẽ là "order", mà ORDER là từ khóa SQL
    #   (ORDER BY) → viết SQL tay phải nhớ để trong ngoặc kép, rất dễ lỗi.
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    # Khóa ngoại (foreign key): số id của người đặt, PHẢI có trong bảng user (database tự chặn số lạ).
    # index=True: trang "đơn của tôi" tìm theo user_id mỗi lần → cần chỉ mục cho nhanh.
    subtotal: Decimal = Field(default=Decimal(0), max_digits=12, decimal_places=2)
    # Tạm tính: tổng (đơn giá × số lượng), trước giảm giá và ship.
    discount: Decimal = Field(default=Decimal(0), max_digits=12, decimal_places=2)
    # Số tiền giảm nhờ coupon.
    shipping_fee: Decimal = Field(default=Decimal(0), max_digits=12, decimal_places=2)
    # Phí ship (0 nếu tạm tính >= 50.00 hoặc dùng FREESHIP).
    coupon_code: str | None = Field(default=None, max_length=20)
    # Mã đã dùng (đã viết hoa), None nếu không dùng.
    total: Decimal = Field(max_digits=12, decimal_places=2)
    # total = subtotal - discount + shipping_fee.
    # Tổng tiền do SERVER tính từ giá trong database, không lấy số frontend gửi lên.
    payment_method: str = Field(max_length=20)
    # "cash" hoặc "momo".
    status: str = Field(default="PENDING", max_length=20)
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(UTC), sa_type=DateTime(timezone=True)
    )
    # default_factory: mỗi đơn mới gọi hàm này một lần → lấy giờ lúc tạo đơn.
    #   (Viết default=datetime.now(UTC) là SAI: giờ bị chốt 1 lần lúc khởi động server.)
    # DateTime(timezone=True): cột TIMESTAMPTZ, lưu kèm múi giờ. Không có thì 10:00 UTC và 10:00
    #   giờ VN trông giống hệt nhau trong database (lệch 7 tiếng mà không ai biết).


class OrderItem(SQLModel, table=True):
    __tablename__ = "order_items"
    id: int | None = Field(default=None, primary_key=True)
    order_id: int = Field(foreign_key="orders.id", index=True)
    # Dòng này thuộc đơn nào.
    product_id: int = Field(foreign_key="product.id")
    name: str = Field(max_length=100)
    unit_price: Decimal = Field(max_digits=10, decimal_places=2)
    # CHỤP LẠI tên và giá LÚC MUA. Mai admin đổi giá áo từ 12.50 lên 20.00 thì đơn cũ vẫn
    #   phải ghi 12.50 (hóa đơn không được tự đổi).
    quantity: int = Field(gt=0)
