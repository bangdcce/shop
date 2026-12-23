# =====================================================================================
# BỐI CẢNH: nơi DUY NHẤT đọc cấu hình (địa chỉ database, khóa bí mật, mật khẩu admin...).
# Các giá trị này KHÔNG viết trong code, vì:
#   - Bí mật: code được đẩy lên GitHub, ai cũng đọc được. Mật khẩu nằm trong code = lộ.
#   - Mỗi nơi một giá trị: máy bạn dùng database local, Render dùng database Neon. Code giống
#     nhau, chỉ khác cấu hình.
# Nên giá trị nằm ở:
#   - máy bạn: file backend/.env (đã có trong .gitignore, git KHÔNG đẩy file này lên);
#   - Render: trang Environment (biến môi trường).
# =====================================================================================

from pydantic_settings import BaseSettings, SettingsConfigDict

# pydantic_settings: thư viện tự đọc biến môi trường / file .env rồi đổ vào một class.


class Settings(BaseSettings):
    # Mỗi dòng bên dưới = một biến cấu hình. Tên ô khớp với tên trong .env, KHÔNG phân biệt hoa
    #   thường: ô database_url ← dòng DATABASE_URL=... trong .env.
    # Thiếu biến bắt buộc → app báo lỗi NGAY khi khởi động ("Field required"), không chạy nửa vời.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    # env_file=".env": đọc file .env trong thư mục đang chạy lệnh (backend/).
    # extra="ignore": .env có dòng thừa (ví dụ TEST_DATABASE_URL) thì bỏ qua, không báo lỗi.
    database_url: str
    # Địa chỉ database, dạng postgresql+psycopg://user:matkhau@localhost:5432/shop_dev
    # `: str` không có `= ...` → BẮT BUỘC phải có trong .env.
    secret_key: str
    # Khóa bí mật để KÝ token (security.py). Ai có khóa này thì tự tạo được token admin giả,
    #   nên tuyệt đối không đưa lên git.
    token_minutes: int = 60
    # Token sống bao nhiêu phút. `= 60` là giá trị mặc định nếu .env không ghi.
    # `: int`: pydantic tự đổi chữ "60" trong .env thành số 60.
    admin_email: str
    # Email của tài khoản admin, seed.py dùng để tạo admin đầu tiên.
    admin_password: str
    # Mật khẩu admin (chỉ nằm trong .env). Database chỉ lưu bản đã mã hóa.
    cors_origins: str = "http://localhost:5173"
    # Những trang web được phép gọi API (xem main.py). Mặc định: trang Vite trên máy bạn.
    momo_partner_code: str = ""
    # Mã shop. Tự đọc từ MOMO_PARTNER_CODE trong .env (không phân biệt hoa thường).
    # = "" là mặc định rỗng: máy CI trên GitHub không có .env vẫn khởi động được.
    momo_access_key: str = ""
    # Mã nhận diện, dùng khi ghép chuỗi ký.
    momo_secret_key: str = ""
    # Khóa bí mật để ký. Không bao giờ in ra màn hình.
    momo_endpoint: str = "https://test-payment.momo.vn/v2/gateway/api/create"
    # Địa chỉ API tạo giao dịch của MoMo UAT. Không bí mật nên ghi thẳng trong code.


settings = Settings()
# Tạo MỘT object settings, đọc .env ngay lúc file này được import lần đầu.
# File khác dùng: `from app.config import settings` rồi settings.database_url...
