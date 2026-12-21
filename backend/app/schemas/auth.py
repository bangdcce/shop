# JSON vào/ra của các đường dẫn /auth/... (đăng ký, đăng nhập, "tôi là ai").
from pydantic import BaseModel, EmailStr, Field

# BaseModel: class gốc cho dữ liệu đi qua mạng. EmailStr: kiểu chữ PHẢI là email hợp lệ.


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
