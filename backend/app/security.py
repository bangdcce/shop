# =====================================================================================
# BỐI CẢNH: mọi thứ về "bạn là ai" và "bạn được làm gì".
#
# Vì sao cần TOKEN? HTTP không có trí nhớ: mỗi yêu cầu là một lần gặp mới, server không nhớ
#   "người này vừa đăng nhập". Cách giải: lúc đăng nhập đúng, server đưa một TẤM THẺ (token).
#   Từ đó, mỗi yêu cầu cần quyền đều đưa thẻ trong header:  Authorization: Bearer <token>
#
# Token ở đây là JWT, gồm 3 phần nối bằng dấu chấm:  xxxxx.yyyyy.zzzzz
#   xxxxx = header   {"alg":"HS256","typ":"JWT"}
#   yyyyy = payload  {"sub":"2","exp":1796030394}   ← ai (user id 2), hết hạn lúc nào
#   zzzzz = CHỮ KÝ: tính từ xxxxx.yyyyy + SECRET_KEY (chỉ server biết)
# Phần payload ai cũng ĐỌC được (chỉ là base64, không phải mã hóa). Nhưng sửa "sub":"2" thành
#   "sub":"1" thì chữ ký không khớp nữa → server từ chối (chạy thật: sửa 1 ký tự → 401).
# Server KHÔNG cần lưu token: chỉ cần kiểm chữ ký và giờ hết hạn.
#
# Dòng chảy GET /auth/me:
#   header Authorization: Bearer eyJ...  → oauth2_scheme lấy phần sau chữ "Bearer "
#   → get_current_user giải mã + kiểm chữ ký + hạn → lấy user id → tìm User trong database
#   → hàm me() nhận User đó
# =====================================================================================

# Bảng User.
from datetime import UTC, datetime, timedelta

# Thư viện PyJWT: tạo và kiểm token JWT.
from typing import Annotated

# datetime.now(UTC): giờ hiện tại theo giờ quốc tế. timedelta: một khoảng thời gian (60 phút).
import jwt

# Gắn thông tin thêm vào kiểu (FastAPI đọc).
from fastapi import Depends, HTTPException

# Depends: FastAPI tự gọi hàm phụ thuộc. HTTPException: ném ra thì FastAPI trả mã lỗi + {"detail": ...}.
from fastapi.security import OAuth2PasswordBearer

# Công cụ đọc header "Authorization: Bearer ...".
from pwdlib import PasswordHash

from app.config import settings

# Lấy secret_key và token_minutes từ .env.
from app.db import SessionDep

# Để tìm user trong database.
from app.models import User

# Thư viện băm mật khẩu.

password_hash = PasswordHash.recommended()
# Chọn cách băm được khuyên dùng hiện nay (Argon2): CHẬM có chủ đích, để kẻ xấu đoán thử hàng
#   tỷ mật khẩu cũng mất rất lâu. auth.py dùng .hash() khi đăng ký và .verify() khi đăng nhập.

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")
# Đọc header Authorization, kiểm nó bắt đầu bằng "Bearer ", trả phần token phía sau.
#   Không có header, hoặc thiếu chữ "Bearer " → tự trả 401 "Not authenticated" (chạy thật).
# tokenUrl="auth/login": báo cho trang /docs biết đăng nhập ở đâu (nút "Authorize").


def create_token(user_id: int) -> str:
    # Tạo token cho user vừa đăng nhập đúng. `-> str`: hàm trả về chữ.
    expires = datetime.now(UTC) + timedelta(minutes=settings.token_minutes)
    # Giờ hết hạn = bây giờ + 60 phút.
    return jwt.encode(
        {"sub": str(user_id), "exp": expires}, settings.secret_key, algorithm="HS256"
    )
    # Tạo JWT:
    #   payload {"sub": "2", "exp": <giờ hết hạn>}. "sub" (subject) = token này của ai. Chuẩn JWT
    #     muốn sub là CHỮ, nên str(2) → "2".
    #   settings.secret_key: khóa để ký.
    #   HS256: cách ký (HMAC-SHA256).
    # Kết quả: chuỗi "eyJhbGciOiJI...", dài 119 ký tự (chạy thật 30/11).


def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)], session: SessionDep
) -> User:
    # "Ai đang gọi?". Hàm nào cần đăng nhập thì khai báo tham số kiểu CurrentUser (cuối file),
    #   FastAPI tự gọi hàm này trước.
    # token: FastAPI lấy từ oauth2_scheme (chuỗi sau "Bearer ").
    # session: phiên database (db.py).
    error = HTTPException(
        401, "Could not validate credentials", headers={"WWW-Authenticate": "Bearer"}
    )
    # Chuẩn bị sẵn MỘT lỗi 401 dùng cho mọi trường hợp token hỏng.
    # Cùng một câu cho mọi lý do (sai chữ ký, hết hạn, user đã bị xóa): không gợi ý cho kẻ xấu
    #   biết token hỏng ở chỗ nào.
    # Header WWW-Authenticate: Bearer: chuẩn HTTP, báo "hãy gửi Bearer token".
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        # Kiểm chữ ký bằng secret_key VÀ kiểm hạn (exp). Đúng hết → payload = {"sub":"2","exp":...}.
        # Sai chữ ký hoặc hết hạn → ném jwt.InvalidTokenError.
        # algorithms=["HS256"]: chỉ chấp nhận đúng cách ký này (chặn chiêu đổi thuật toán).
        user_id = int(payload["sub"])
        # Lấy "2" → số 2. Thiếu "sub" → KeyError. "sub" không phải số → ValueError.
    except (jwt.InvalidTokenError, KeyError, ValueError):
        # Bắt cả 3 loại lỗi ở trên.
        raise error
        # → 401 "Could not validate credentials". Frontend (App.tsx) thấy 401 → xóa token → về /login.
    user = session.get(User, user_id)
    # Tìm user theo khóa chính: SELECT * FROM user WHERE id = 2.
    if user is None:
        raise error
        # Token đúng chữ ký nhưng user đã bị xóa → vẫn 401.
    return user
    # Trả object User cho hàm xử lý.


CurrentUser = Annotated[User, Depends(get_current_user)]
# Tên ngắn: "User đang đăng nhập". Hàm có `user: CurrentUser` → FastAPI tự chạy get_current_user.


def require_admin(user: CurrentUser) -> User:
    # "Có phải admin không?". Chạy SAU get_current_user (vì tham số là CurrentUser).
    if user.role != "admin":
        raise HTTPException(403, "Admins only")
        # 401 = "tôi không biết bạn là ai". 403 = "tôi biết bạn là ai, nhưng bạn không được làm việc này".
        # Chạy thật: token khách gọi POST /products → 403 "Admins only".
    return user


AdminUser = Annotated[User, Depends(require_admin)]
# Tên ngắn: "User phải là admin". routes/products.py dùng cho POST /products.
# Chuỗi tự động: AdminUser → require_admin → CurrentUser → get_current_user → oauth2_scheme.
