# =====================================================================================
# BỐI CẢNH: cửa nói chuyện với database PostgreSQL.
# Python không tự biết nói với PostgreSQL. Chuỗi phía sau:
#   code của mình → SQLModel (đổi class Python thành câu SQL) → SQLAlchemy engine
#   → psycopg (driver: gửi câu SQL qua mạng, cổng 5432) → PostgreSQL
# (Java: Hibernate/JPA → JDBC driver → database.)
# =====================================================================================

from typing import Annotated

# Annotated[Kiểu, thông_tin_thêm]: gắn thêm thông tin vào một kiểu. FastAPI đọc phần thêm đó.
from fastapi import Depends

# Depends: cơ chế "tiêm phụ thuộc" (dependency injection) của FastAPI (giống @Autowired của Spring).
from sqlmodel import Session, create_engine

# Session: một phiên làm việc với database. create_engine: tạo "nhà máy" kết nối.
from app.config import settings

# Để lấy settings.database_url từ .env.

engine = create_engine(settings.database_url, pool_pre_ping=True)
# engine: giữ một "bể" (pool) các kết nối tới database và dùng lại chúng, vì mở kết nối mới
#   mỗi lần rất chậm. Chỉ tạo MỘT engine cho cả app.
# pool_pre_ping=True: trước khi dùng một kết nối cũ trong bể, gửi thử một câu nhỏ xem nó còn sống
#   không. Lý do: Neon (database trên mạng) tự cắt kết nối để lâu không dùng. Thiếu dòng này thì
#   yêu cầu đầu tiên sau lúc nghỉ bị lỗi 500.


def get_session():
    # Hàm cấp Session cho mỗi yêu cầu HTTP. FastAPI gọi nó, không phải mình.
    with Session(engine) as session:
        # Mở một phiên. `with` bảo đảm phiên được ĐÓNG khi xong, kể cả khi có lỗi
        #   (giống try/finally, hoặc try-with-resources của Java).
        yield session
        # yield: "đưa session cho hàm xử lý dùng, rồi chờ ở đây".
        # Dòng chảy của một yêu cầu GET /products:
        #   1. FastAPI gọi get_session() → chạy tới yield → lấy session
        #   2. FastAPI gọi list_products(session=...) → hàm dùng session hỏi database
        #   3. Trả lời xong, FastAPI quay lại đây → ra khỏi `with` → đóng session
        # Mỗi yêu cầu có session RIÊNG: hai khách gọi cùng lúc không đụng nhau.


SessionDep = Annotated[Session, Depends(get_session)]
# Đặt tên ngắn cho "một Session lấy từ get_session".
# Hàm nào có tham số `session: SessionDep` thì FastAPI tự gọi get_session() và truyền vào.
# Không có cái này thì mỗi hàm phải tự viết: with Session(engine) as session: ...
