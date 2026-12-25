# JSON vào/ra của các đường dẫn /auth/... (đăng ký, đăng nhập, "tôi là ai").
from pydantic import BaseModel, EmailStr, Field, field_validator

# BaseModel: class gốc cho dữ liệu đi qua mạng. EmailStr: kiểu chữ PHẢI là email hợp lệ.


class UserIn(BaseModel):
    # JSON nhận vào khi POST /auth/register.
    email: EmailStr
    # Phải là email hợp lệ. Chạy thật: "...@shop.test" bị từ chối (422), vì .test là tên miền dành riêng.
    password: str = Field(min_length=8, max_length=64)
    # Mật khẩu 8..64 ký tự. Chạy thật: "123" → 422 "String should have at least 8 characters".
    # QA-practice (24/12): thêm trần 64 + luật ở hàm dưới (có chữ, có số, không khoảng trắng).

    @field_validator("password")
    @classmethod
    def password_rules(cls, value: str) -> str:
        # Chạy SAU khi đã qua luật độ dài ở trên. Sai luật nào → 422 kèm câu báo lỗi đó.
        if any(ch.isspace() for ch in value):
            raise ValueError("Password must not contain spaces")
        if not any(ch.isalpha() for ch in value):
            raise ValueError("Password must contain at least one letter")
        if not any(ch.isdigit() for ch in value):
            raise ValueError("Password must contain at least one digit")
        return value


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
