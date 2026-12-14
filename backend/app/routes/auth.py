# =====================================================================================
# BỐI CẢNH: 3 đường dẫn về tài khoản (Tech Lead chạy thật ngày 30/11):
#   POST /auth/register  JSON {"email","password"}       → 201 {"id","email","role"}  | 409 trùng email | 422 sai dữ liệu
#   POST /auth/login     FORM username=...&password=...  → 200 {"access_token": "eyJ..."} | 401 sai
#   GET  /auth/me        header Authorization: Bearer ... → 200 {"id","email","role"}  | 401
# Frontend: Login.tsx gọi /auth/login (qua api.ts login()), App.tsx gọi /auth/me.
# =====================================================================================

# CurrentUser: "người đang đăng nhập". create_token: tạo JWT. password_hash: băm / kiểm mật khẩu.
from typing import Annotated

# Gắn thông tin thêm vào kiểu.
from fastapi import APIRouter, Depends, HTTPException

# APIRouter: một nhóm đường dẫn, main.py gắn vào app bằng include_router.
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import select

# select: tạo câu SQL SELECT.
from app.db import SessionDep

# Phiên database cho mỗi yêu cầu.
from app.models import Token, User, UserIn, UserOut

# User = bảng. UserIn / UserOut / Token = hình dạng JSON vào/ra (xem models.py).
from app.security import CurrentUser, create_token, password_hash

# Class đọc body kiểu FORM gồm username + password, theo chuẩn OAuth2.

router = APIRouter(prefix="/auth", tags=["auth"])
# prefix="/auth": mọi đường dẫn trong file tự có "/auth" ở đầu ("/login" → "/auth/login").
# tags: gom nhóm trong trang /docs.


@router.post("/register", status_code=201, response_model=UserOut)
# POST /auth/register. status_code=201 = "Created" (đã tạo mới), chuẩn cho việc tạo.
# response_model=UserOut: dù hàm trả object User (có hashed_password), FastAPI CHỈ gửi các ô của
#   UserOut (id, email, role). Đây là chốt chặn để mật khẩu băm không bao giờ lọt ra JSON.
def register(data: UserIn, session: SessionDep):
    # data: FastAPI đọc body JSON, kiểm theo UserIn (email hợp lệ, mật khẩu >= 8). Sai → 422,
    #   hàm này KHÔNG chạy.
    existing = session.exec(select(User).where(User.email == data.email)).first()
    # SELECT * FROM user WHERE email = '...' LIMIT 1. Có → existing là User; không → None.
    if existing is not None:
        raise HTTPException(409, "Email already registered")
        # 409 Conflict: trùng với thứ đã có. Chạy thật: đăng ký lại cùng email → 409.

    user = User(email=data.email, hashed_password=password_hash.hash(data.password))
    # Tạo object User trong Python (chưa vào database).
    # password_hash.hash("matkhau"): băm một chiều. Chỉ bản băm được lưu, mật khẩu thật bỏ đi.
    # role không truyền → mặc định "customer". Khách không tự đặt mình làm admin được.
    session.add(user)
    # Đưa vào danh sách "sẽ lưu" của phiên (chưa ghi).
    session.commit()
    # GHI THẬT vào database (INSERT INTO user ...). Lúc này database đánh id.
    session.refresh(user)
    # Đọc lại dòng vừa ghi để object có id (trước đó id = None).
    return user
    # FastAPI lọc qua UserOut → {"id":2,"email":"...","role":"customer"}, mã 201.


@router.post("/login", response_model=Token)
# POST /auth/login. Trả JSON hình dạng Token.
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], session: SessionDep):
    # form: FastAPI đọc body kiểu FORM (username=...&password=...), KHÔNG đọc JSON.
    #   Vì sao form: chuẩn OAuth2 quy định vậy, nên nút "Authorize" ở /docs và mọi công cụ theo chuẩn
    #   đều dùng được. Gửi JSON → 422 "Field required" (chạy thật).
    # Depends() rỗng: "hãy tự tạo OAuth2PasswordRequestForm từ yêu cầu".
    user = session.exec(select(User).where(User.email == form.username)).first()
    # Ô tên "username" (theo chuẩn) nhưng mình chứa email trong đó. Tìm user có email đó.
    if user is None or not password_hash.verify(form.password, user.hashed_password):
        # Không có user, HOẶC có user nhưng mật khẩu sai.
        # verify: băm mật khẩu vừa gõ theo cùng cách rồi so với bản băm đã lưu.
        raise HTTPException(401, "Wrong email or password")
        # CÙNG một câu cho cả hai trường hợp. Nếu báo "email không tồn tại" riêng, kẻ xấu dò được
        #   email nào đã đăng ký (user enumeration).
    return Token(access_token=create_token(user.id))
    # Đúng → tạo JWT có sub = id của user → {"access_token":"eyJ...","token_type":"bearer"}.


@router.get("/me", response_model=UserOut)
# GET /auth/me: "tôi là ai?". Frontend gọi mỗi lần mở trang có token.
def me(user: CurrentUser):
    # CurrentUser → FastAPI tự chạy get_current_user (security.py): đọc header, kiểm token, tìm user.
    #   Token hỏng → 401 trước khi tới đây.
    return user
    # Trả user, lọc qua UserOut → {"id":2,"email":"...","role":"customer"}.
