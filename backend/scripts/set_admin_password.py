"""set_admin_password.py: đổi mật khẩu của tài khoản admin thành ADMIN_PASSWORD hiện tại trong .env.
Chạy (trong thư mục backend):  uv run python -m scripts.set_admin_password
"""

# =====================================================================================
# BỐI CẢNH: seed_admin() (app/seed.py) chỉ TẠO admin khi chưa có. Admin đã có rồi thì nó bỏ qua,
#   kể cả khi bạn đã đổi ADMIN_PASSWORD trong .env hay trên Render. Vì vậy đổi biến môi trường
#   KHÔNG đổi được mật khẩu trong database. Script này làm bước còn thiếu: băm mật khẩu mới rồi
#   GHI ĐÈ cột hashed_password của admin.
# Database nào bị sửa: database mà DATABASE_URL đang trỏ tới (dòng đầu output sẽ in tên máy chủ,
#   không in mật khẩu), để bạn nhìn và biết chắc.
# =====================================================================================

from sqlmodel import Session, select

# Session: phiên làm việc với database. select: tạo câu SELECT.
from app.config import settings

# settings.admin_email / settings.admin_password: đọc từ .env (hoặc biến môi trường).
from app.db import engine

# Engine: "đường ống" tới database theo DATABASE_URL.
from app.models import User

# Bảng user.
from app.security import password_hash

# Cùng bộ băm với lúc đăng nhập, nên đăng nhập kiểm được mật khẩu mới.

print(f"database: {engine.url.host}/{engine.url.database}")
# In tên máy chủ + tên database (KHÔNG in mật khẩu trong chuỗi kết nối). Ví dụ "ep-xxx.neon.tech/neondb".

with Session(engine) as session:
    # Mở phiên. Ra khỏi khối `with` thì phiên tự đóng.
    admin = session.exec(select(User).where(User.email == settings.admin_email)).first()
    # Tìm user có email admin. .first(): lấy dòng đầu, không có thì None.
    if admin is None:
        raise SystemExit(f"Không có user {settings.admin_email} trong database này: không đổi gì")
        # Dừng, báo lỗi. Không tự tạo admin ở đây: việc tạo là của seed_admin().
    admin.hashed_password = password_hash.hash(settings.admin_password)
    # Băm mật khẩu mới. Database chỉ lưu bản băm, không bao giờ lưu mật khẩu gốc.
    session.add(admin)
    # Đánh dấu dòng này cần lưu.
    session.commit()
    # Ghi thật xuống database.
    print(f"đã đổi mật khẩu cho {settings.admin_email}")
    # In email để xác nhận. Không in mật khẩu: log và terminal có thể bị người khác đọc.
