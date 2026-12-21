# Bảng "product": các món hàng trong shop.
from decimal import Decimal

# Decimal: số thập phân CHÍNH XÁC, dùng cho tiền. float thì 0.1 + 0.2 = 0.30000000000000004.
from sqlmodel import Field, SQLModel

# SQLModel: class gốc cho bảng. Field: khai báo luật cho từng cột (khóa chính, độ dài, >0...).


class Product(SQLModel, table=True):
    # table=True → SQLModel biết đây là bảng "product" trong database.
    id: int | None = Field(default=None, primary_key=True)
    # Khóa chính (primary key): số riêng của mỗi dòng. `int | None = None`: lúc mới tạo trong
    #   Python chưa có id (None); khi INSERT, database tự đánh số 1, 2, 3...
    name: str = Field(max_length=100)
    # Tên món, tối đa 100 ký tự (cột VARCHAR(100)).
    price: Decimal = Field(max_digits=10, decimal_places=2, gt=0)
    # Giá: tối đa 10 chữ số, 2 số lẻ (NUMERIC(10,2)), gt=0 nghĩa là phải > 0.
    # Khi trả JSON, FastAPI viết Decimal thành chữ "7.00" (vì thế frontend có price: string).
    stock: int = Field(ge=0)
    # Số hàng trong kho. ge=0: lớn hơn hoặc bằng 0 (không có kho âm).
