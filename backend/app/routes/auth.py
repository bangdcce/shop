# =====================================================================================
# TẦNG ROUTE (controller) cho tài khoản (Tech Lead chạy thật ngày 30/11):
#   POST /auth/register  JSON {"email","password"}       → 201 {"id","email","role"}  | 409 trùng email | 422 sai dữ liệu
#   POST /auth/login     FORM username=...&password=...  → 200 {"access_token": "eyJ..."} | 401 sai
#   GET  /auth/me        header Authorization: Bearer ... → 200 {"id","email","role"}  | 401
# Frontend: Login.tsx gọi /auth/login (qua api.ts login()), App.tsx gọi /auth/me.
# Luật đăng ký / đăng nhập nằm ở app/services/auth_service.py.
# =====================================================================================
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm

# Class đọc body kiểu FORM gồm username + password, theo chuẩn OAuth2.
from app.db import SessionDep
from app.schemas.auth import Token, UserIn, UserOut
from app.security import CurrentUser
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])
# prefix="/auth": mọi đường dẫn trong file tự có "/auth" ở đầu ("/login" → "/auth/login").
# tags: gom nhóm trong trang /docs.


@router.post("/register", status_code=201, response_model=UserOut)
# POST /auth/register. status_code=201 = "Created" (đã tạo mới), chuẩn cho việc tạo.
# response_model=UserOut: dù service trả object User (có hashed_password), FastAPI CHỈ gửi các ô của
#   UserOut (id, email, role). Đây là chốt chặn để mật khẩu băm không bao giờ lọt ra JSON.
def register(data: UserIn, session: SessionDep):
    # data: FastAPI đọc body JSON, kiểm theo UserIn (email hợp lệ, mật khẩu >= 8). Sai → 422,
    #   hàm này KHÔNG chạy.
    return auth_service.register_user(session, data)


@router.post("/login", response_model=Token)
# POST /auth/login. Trả JSON hình dạng Token.
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], session: SessionDep):
    # form: FastAPI đọc body kiểu FORM (username=...&password=...), KHÔNG đọc JSON.
    #   Vì sao form: chuẩn OAuth2 quy định vậy, nên nút "Authorize" ở /docs và mọi công cụ theo chuẩn
    #   đều dùng được. Gửi JSON → 422 "Field required" (chạy thật).
    # Depends() rỗng: "hãy tự tạo OAuth2PasswordRequestForm từ yêu cầu".
    # Ô tên "username" (theo chuẩn) nhưng mình chứa email trong đó.
    return Token(access_token=auth_service.login(session, form.username, form.password))
    # Đúng → {"access_token":"eyJ...","token_type":"bearer"}. Sai → service ném Unauthorized → 401.


@router.get("/me", response_model=UserOut)
# GET /auth/me: "tôi là ai?". Frontend gọi mỗi lần mở trang có token.
def me(user: CurrentUser):
    # CurrentUser → FastAPI tự chạy get_current_user (security.py): đọc header, kiểm token, tìm user.
    #   Token hỏng → 401 trước khi tới đây.
    return user
    # Trả user, lọc qua UserOut → {"id":2,"email":"...","role":"customer"}.
