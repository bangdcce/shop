# Bảng "user": người dùng đã đăng ký.
from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    # Số riêng, database tự đánh. Token chứa số này (sub = "2").
    email: str = Field(unique=True, index=True, max_length=100)
    # unique=True: database CẤM hai dòng trùng email (tầng chặn cuối, kể cả khi code quên kiểm).
    # index=True: tạo chỉ mục để tìm theo email nhanh (đăng nhập tìm theo email mỗi lần).
    hashed_password: str
    # Mật khẩu ĐÃ BĂM (hash), không phải mật khẩu thật. Ví dụ "$argon2id$v=19$m=65536...".
    # Băm là biến đổi MỘT CHIỀU: từ mật khẩu ra bản băm thì dễ, từ bản băm ra mật khẩu thì không.
    # Lộ database thì kẻ xấu cũng không đọc được mật khẩu khách.
    # Vì cột này mà API KHÔNG BAO GIỜ trả thẳng User: luôn lọc qua UserOut (app/schemas/auth.py).
    role: str = Field(default="customer", max_length=20)
    # Vai trò: mặc định "customer". Admin chỉ được tạo bởi seed.py (role="admin").
