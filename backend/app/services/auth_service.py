# Luật về tài khoản: đăng ký và đăng nhập.
from sqlmodel import Session, select

from app.errors import Conflict, Unauthorized
from app.models import User
from app.schemas.auth import UserIn
from app.security import create_token, password_hash

# create_token: tạo JWT. password_hash: băm / kiểm mật khẩu (xem security.py).


def register_user(session: Session, data: UserIn) -> User:
    existing = session.exec(select(User).where(User.email == data.email)).first()
    # SELECT * FROM user WHERE email = '...' LIMIT 1. Có → existing là User; không → None.
    if existing is not None:
        raise Conflict("Email already registered")
        # 409 Conflict: trùng với thứ đã có. Chạy thật: đăng ký lại cùng email → 409.

    user = User(email=data.email, hashed_password=password_hash.hash(data.password))
    # Tạo object User trong Python (chưa vào database).
    # password_hash.hash("matkhau"): băm một chiều. Chỉ bản băm được lưu, mật khẩu thật bỏ đi.
    # role không truyền → mặc định "customer". Khách không tự đặt mình làm admin được.
    session.add(user)
    session.commit()
    # GHI THẬT vào database (INSERT INTO user ...). Lúc này database đánh id.
    session.refresh(user)
    # Đọc lại dòng vừa ghi để object có id (trước đó id = None).
    return user
    # Trả User (CÓ hashed_password). Route lọc qua UserOut trước khi gửi ra mạng.


def login(session: Session, email: str, password: str) -> str:
    # Trả chuỗi token nếu đúng email + mật khẩu.
    user = session.exec(select(User).where(User.email == email)).first()
    if user is None or not password_hash.verify(password, user.hashed_password):
        # Không có user, HOẶC có user nhưng mật khẩu sai.
        # verify: băm mật khẩu vừa gõ theo cùng cách rồi so với bản băm đã lưu.
        raise Unauthorized("Wrong email or password")
        # CÙNG một câu cho cả hai trường hợp. Nếu báo "email không tồn tại" riêng, kẻ xấu dò được
        #   email nào đã đăng ký (user enumeration).
    return create_token(user.id)
    # JWT có sub = id của user.
