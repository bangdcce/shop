"""reset_e2e_db.py: đưa database TEST (shop_test) về trạng thái biết trước, trước mỗi lần chạy E2E.
Playwright gọi file này tự động (e2e/global-setup.ts). Chạy tay:  uv run python -m scripts.reset_e2e_db
"""

# =====================================================================================
# BỐI CẢNH: test E2E bấm thật trên trang, gọi API thật, ghi vào database thật.
# Nếu dùng shop_dev: test thêm "E2E Pen" vào cửa hàng bạn đang dùng, và kết quả test phụ thuộc
#   vào thứ bạn đã bấm tay hôm trước → hôm xanh hôm đỏ (test "flaky").
# Nên E2E dùng shop_test (cùng database với pytest), và TRƯỚC mỗi lần chạy thì xóa sạch rồi đổ lại
#   dữ liệu mẫu. Sau bước này luôn có đúng:
#     sản phẩm id 1 Blue T-shirt 12.50 (10) · id 2 Coffee mug 7.00 (0) · id 3 Notebook 3.25 (42)
#     user id 1 = admin E2E (email/mật khẩu do playwright.config.ts truyền vào, chỉ dùng cho shop_test)
# =====================================================================================

import os
# os.environ: biến môi trường của tiến trình này (đọc và ghi được).
from dotenv import dotenv_values
# Đọc file .env thành dict, KHÔNG nạp vào môi trường (để không vô tình lấy DATABASE_URL của shop_dev).

test_url = os.environ.get("TEST_DATABASE_URL") or dotenv_values(".env").get("TEST_DATABASE_URL")
# Lấy địa chỉ database test: ưu tiên biến môi trường, không có thì đọc dòng TEST_DATABASE_URL trong .env.
#   (Giống hệt tests/conftest.py của pytest.)
if not test_url:
    raise SystemExit("Thiếu TEST_DATABASE_URL trong backend/.env: dừng để không đụng shop_dev")
    # Dừng hẳn. Thà không chạy test còn hơn xóa nhầm database bạn đang dùng.
os.environ["DATABASE_URL"] = test_url
# GHI ĐÈ trước khi import app.*: config.py đọc DATABASE_URL lúc được import, biến môi trường thắng .env.
#   Vì vậy 3 dòng import bên dưới PHẢI nằm sau dòng này (đặt lên đầu file là lại trỏ vào shop_dev).

from alembic import command  # noqa: E402
# Alembic: công cụ tạo/cập nhật bảng (migration). E402 = "import không ở đầu file", cố ý (xem trên).
from alembic.config import Config  # noqa: E402
# Đọc alembic.ini để biết thư mục migrations.
from sqlalchemy import text  # noqa: E402
# text("..."): viết câu SQL thô.

from app.db import engine  # noqa: E402
# Engine đã trỏ vào shop_test nhờ dòng ghi đè ở trên.
from app.seed import seed, seed_admin  # noqa: E402
# Hai hàm đổ dữ liệu mẫu của seed.py.

command.upgrade(Config("alembic.ini"), "head")
# Tạo/cập nhật mọi bảng lên phiên bản mới nhất. Bảng đã đủ thì không làm gì.
with engine.begin() as conn:
    # Mở kết nối + giao dịch; ra khỏi `with` thì tự COMMIT.
    conn.execute(text('TRUNCATE product, "user" RESTART IDENTITY'))
    # Xóa sạch 2 bảng. RESTART IDENTITY: đếm id lại từ 1 → Blue T-shirt luôn là id 1.
    # "user" có ngoặc kép vì user là từ khóa của PostgreSQL.
seed()
# Đổ 3 sản phẩm mẫu.
seed_admin()
# Tạo admin từ ADMIN_EMAIL / ADMIN_PASSWORD (Playwright truyền giá trị E2E qua biến môi trường).
print("shop_test reset: 3 products + 1 admin")
# Dòng này hiện trong log của Playwright, để biết bước reset đã chạy.
