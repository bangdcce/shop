"""seed.py: put sample products into the database. Run:  uv run python -m app.seed
Safe to run many times: it only adds products when the table is empty (idempotent)."""

# =====================================================================================
# BỐI CẢNH: database mới tạo thì rỗng: trang web không có gì để hiện, không có admin để đăng nhập.
# File này đổ dữ liệu mẫu vào: 3 sản phẩm + 1 tài khoản admin (email/mật khẩu lấy từ .env).
# Chạy bằng tay một lần:  uv run python -m app.seed   (trong thư mục backend)
# Chạy lại nhiều lần cũng không sao: đã có thì bỏ qua (idempotent = chạy 1 lần hay 10 lần đều
#   ra cùng kết quả). Render chạy lệnh này mỗi lần deploy, nên tính chất này rất quan trọng.
# =====================================================================================

from decimal import Decimal

# Số tiền chính xác.
from sqlmodel import Session, select

# Hai bảng cần đổ dữ liệu.
from app.config import settings

# Session: phiên database. select: tạo câu SELECT.
from app.db import engine

# Dùng thẳng engine (không qua FastAPI), vì file này chạy riêng, không có yêu cầu HTTP nào.
from app.models import Product, User

# Lấy admin_email / admin_password từ .env.
from app.security import password_hash

# Để băm mật khẩu admin trước khi lưu.


def sample_products() -> list[Product]:
    # Trả về 3 món mẫu (chưa lưu). `-> list[Product]`: hàm trả về danh sách Product.
    return [
        Product(name="Blue T-shirt", price=Decimal("12.50"), stock=10),
        # Decimal("12.50") viết bằng CHỮ: Decimal(12.50) từ số float có thể mang sai số nhỏ.
        Product(name="Coffee mug", price=Decimal("7.00"), stock=0),
        # stock=0: để thử chữ "Hết hàng" và bộ lọc "Chỉ còn hàng".
        Product(name="Notebook", price=Decimal("3.25"), stock=42),
    ]
    # Thứ tự thêm → id: 1 = Blue T-shirt, 2 = Coffee mug, 3 = Notebook (khi bảng rỗng từ đầu).


def seed() -> None:
    # Thêm sản phẩm mẫu nếu bảng rỗng. `-> None`: hàm không trả gì.
    with Session(engine) as session:
        # Mở phiên, tự đóng khi xong.
        if session.exec(select(Product)).first() is not None:
            # Lấy thử 1 dòng. Có ít nhất 1 món → không thêm (tránh nhân đôi dữ liệu mỗi lần chạy).
            print("product table already has data: nothing added")
            return
        products = sample_products()
        session.add_all(products)
        # Đưa cả 3 món vào danh sách sẽ lưu.
        session.commit()
        # Ghi thật.
        print(f"added {len(products)} products")
        # f"...{...}": chuỗi có nhét biến (giống `...${}` của JavaScript). In ra "added 3 products".


def seed_admin() -> None:
    # Tạo tài khoản admin nếu chưa có. Không có cách nào khác để có admin: /auth/register luôn tạo customer.
    with Session(engine) as session:
        found = session.exec(select(User).where(User.email == settings.admin_email)).first()
        # Tìm user có email admin.
        if found is not None:
            print("admin already exists: nothing added")
            return
        admin = User(
            email=settings.admin_email,
            hashed_password=password_hash.hash(settings.admin_password),
            # Băm mật khẩu admin từ .env, chỉ lưu bản băm.
            role="admin",
        )
        session.add(admin)
        session.commit()
        print(f"added admin {settings.admin_email}")
        # In email (không in mật khẩu: log có thể bị người khác đọc).


if __name__ == "__main__":
    # Chỉ chạy khi file được gọi TRỰC TIẾP (python -m app.seed). Khi file khác import seed.py
    #   (ví dụ test) thì 2 dòng dưới KHÔNG chạy. (Giống public static void main của Java.)
    seed()
    seed_admin()
