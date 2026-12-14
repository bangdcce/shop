# =====================================================================================
# BỐI CẢNH: hình dạng dữ liệu của backend. Có 2 loại class, đừng lẫn:
#
#   1. class ...(SQLModel, table=True)  → một BẢNG trong database.
#      Product → bảng product, User → bảng user. Mỗi ô = một cột.
#
#   2. class ...(BaseModel)             → hình dạng dữ liệu ĐI QUA MẠNG (JSON vào / JSON ra).
#      UserIn    = JSON khách GỬI LÊN khi đăng ký   {"email": ..., "password": ...}
#      UserOut   = JSON API TRẢ VỀ về người dùng    {"id": ..., "email": ..., "role": ...}
#      ProductIn = JSON admin GỬI LÊN khi thêm hàng {"name": ..., "price": ..., "stock": ...}
#      Token     = JSON API trả về khi đăng nhập
#
# Vì sao tách: bảng User có hashed_password. Nếu API trả thẳng object User thì bản mã hóa mật
#   khẩu lộ ra JSON. UserOut chỉ có id/email/role → không bao giờ lộ.
#   Và khách không được tự gửi "id" hay "role": "admin" khi đăng ký → UserIn không có các ô đó.
# (Java: Entity (@Entity) vs DTO.)
#
# Pydantic KIỂM dữ liệu vào: sai kiểu / sai luật → FastAPI tự trả 422, hàm của mình không chạy.
# =====================================================================================

from decimal import Decimal

# SQLModel: class gốc cho bảng. Field: khai báo luật cho từng cột (khóa chính, độ dài, >0...).
from pydantic import BaseModel, EmailStr

# Decimal: số thập phân CHÍNH XÁC, dùng cho tiền. float thì 0.1 + 0.2 = 0.30000000000000004.
from sqlmodel import Field, SQLModel

# BaseModel: class gốc cho dữ liệu đi qua mạng. EmailStr: kiểu chữ PHẢI là email hợp lệ.


class Product(SQLModel, table=True):
    # table=True → SQLModel biết đây là bảng "product" trong database.
    id: int | None = Field(default=None, primary_key=True)
    # Khóa chính (primary key): số riêng của mỗi dòng. `int | None = None`: lúc mới tạo trong
    #   Python chưa có id (None); khi INSERT, database tự đánh số 1, 2, 3...
    name: str = Field(
        max_length=100,
    )
    # Tên món, tối đa 100 ký tự (cột VARCHAR(100)).
    price: Decimal = Field(max_digits=10, decimal_places=2, gt=0)
    # Giá: tối đa 10 chữ số, 2 số lẻ (NUMERIC(10,2)), gt=0 nghĩa là phải > 0.
    # Khi trả JSON, FastAPI viết Decimal thành chữ "7.00" (vì thế frontend có price: string).
    stock: int = Field(ge=0)
    # Số hàng trong kho. ge=0: lớn hơn hoặc bằng 0 (không có kho âm).


class User(SQLModel, table=True):
    # Bảng "user": người dùng đã đăng ký.
    id: int | None = Field(default=None, primary_key=True)
    # Số riêng, database tự đánh. Token chứa số này (sub = "2").
    email: str = Field(unique=True, index=True, max_length=100)
    # unique=True: database CẤM hai dòng trùng email (tầng chặn cuối, kể cả khi code quên kiểm).
    # index=True: tạo chỉ mục để tìm theo email nhanh (đăng nhập tìm theo email mỗi lần).
    hashed_password: str
    # Mật khẩu ĐÃ BĂM (hash), không phải mật khẩu thật. Ví dụ "$argon2id$v=19$m=65536...".
    # Băm là biến đổi MỘT CHIỀU: từ mật khẩu ra bản băm thì dễ, từ bản băm ra mật khẩu thì không.
    # Lộ database thì kẻ xấu cũng không đọc được mật khẩu khách.
    role: str = Field(default="customer", max_length=20)
    # Vai trò: mặc định "customer". Admin chỉ được tạo bởi seed.py (role="admin").


class UserIn(BaseModel):
    # JSON nhận vào khi POST /auth/register.
    email: EmailStr
    # Phải là email hợp lệ. Chạy thật: "...@shop.test" bị từ chối (422), vì .test là tên miền dành riêng.
    password: str = Field(min_length=8)
    # Mật khẩu ít nhất 8 ký tự. Chạy thật: "123" → 422 "String should have at least 8 characters".


class UserOut(BaseModel):
    # JSON trả ra về một người dùng. KHÔNG có hashed_password.
    id: int
    email: str
    role: str


class Token(BaseModel):
    # JSON trả ra khi đăng nhập đúng: {"access_token":"eyJ...","token_type":"bearer"}
    access_token: str
    # Chuỗi token (JWT), dài khoảng 119 ký tự, 3 phần nối bằng dấu chấm.
    token_type: str = "bearer"
    # Chuẩn OAuth2 yêu cầu có ô này. "bearer" = "ai CẦM token thì được vào" → nên phải giữ kín token.


class ProductIn(BaseModel):
    # JSON admin gửi lên khi POST /products. Không có id: id do database đánh, khách không được tự đặt.
    name: str = Field(min_length=1, max_length=100)
    # Không được rỗng, tối đa 100 ký tự.
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    # Giá > 0, tối đa 2 số lẻ. Gửi 1.999 → 422.
    stock: int = Field(ge=0)
    # Kho >= 0. Gửi -1 → 422.
