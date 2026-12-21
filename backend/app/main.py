"""main.py: builds the FastAPI app. uvicorn starts it with:  uv run uvicorn app.main:app --reload"""

# =====================================================================================
# BỐI CẢNH: đây là điểm bắt đầu của BACKEND (phần chạy trên máy chủ, viết bằng Python).
#
#   Trình duyệt (frontend, JavaScript)  ──HTTP──>  uvicorn  ──>  FastAPI app (file này)
#     routes/    (controller) products.py, auth.py, orders.py : đọc HTTP, gọi service
#        │
#        ▼
#     services/  (luật shop)  product_service, auth_service, order_service : kiểm luật, đọc/ghi DB
#        │          dùng models/ (bảng) và schemas/ (JSON vào/ra)
#        ▼ SQL qua db.py
#     PostgreSQL (database)
#   Service gặp lỗi nghiệp vụ thì ném AppError (errors.py); handler ở dưới đổi thành mã HTTP.
#
# Ai làm gì:
#   - uvicorn: chương trình "nghe" ở cổng 8000. Nó nhận chữ HTTP thô từ mạng, đưa cho FastAPI,
#     rồi gửi câu trả lời của FastAPI trở lại. (Giống Tomcat trong Java.)
#   - FastAPI: đọc đường dẫn (/products/2), chọn hàm Python đúng, kiểm dữ liệu vào, đổi kết quả
#     ra JSON. (Giống Spring MVC: @GetMapping ~ @router.get.)
#   - Lệnh `uv run uvicorn app.main:app` nghĩa là: vào file app/main.py, lấy biến tên `app`.
#
# Vì sao backend phải tồn tại, sao frontend không nói thẳng với database?
#   - Code frontend nằm trong trình duyệt của KHÁCH: ai cũng mở F12 ra đọc được. Nếu mật khẩu
#     database nằm ở đó thì ai cũng xóa được cả database.
#   - Backend chạy trên máy của mình: giữ bí mật (.env), kiểm quyền (admin hay không), kiểm dữ
#     liệu (giá phải > 0), rồi mới đụng tới database.
# =====================================================================================
import os

from fastapi import FastAPI, Request

# Lấy class FastAPI: tạo ra "ứng dụng web". Request: thông tin một yêu cầu (handler lỗi cần).
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# CORSMiddleware: phần cho phép trang ở địa chỉ KHÁC (localhost:5173) gọi API này (xem dưới).
from sqlmodel import select

# select: hàm tạo câu SQL SELECT bằng Python (dùng ở /health).
from app.config import settings

# settings: các giá trị đọc từ file .env (địa chỉ database, khóa bí mật, CORS_ORIGINS...).
from app.db import SessionDep

# SessionDep: "cho tôi một phiên làm việc với database" (giải thích trong db.py).
from app.errors import AppError

# Lớp cha của mọi lỗi nghiệp vụ mà service ném ra.
from app.routes import auth, orders, products

# Ba file chứa các đường dẫn: routes/auth.py, routes/products.py, routes/orders.py.


app = FastAPI(title="Shop API", version="0.1.0")
# Tạo ứng dụng. title/version hiện ở trang http://127.0.0.1:8000/docs (trang thử API tự sinh).
app.include_router(products.router)
# Gắn mọi đường dẫn /products... của file routes/products.py vào app.
#   Thiếu dòng này: GET /products trả 404, dù hàm vẫn nằm trong file.
app.include_router(auth.router)
# Gắn mọi đường dẫn /auth/... (register, login, me).
app.include_router(orders.router)
# (SHOP-030) Gắn /orders: đặt hàng, xem đơn của tôi.


@app.exception_handler(AppError)
# Khi BẤT KỲ hàm nào (thường là service) ném AppError hoặc lớp con (NotFound, Conflict...),
#   FastAPI không trả 500 mà gọi hàm này.
def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    # Ví dụ: Conflict("Not enough stock for Mug") → HTTP 409 {"detail": "Not enough stock for Mug"}.
    # Cùng hình dạng {"detail": ...} như HTTPException → frontend và test không phải đổi gì.


app.add_middleware(
    # middleware = lớp chạy TRƯỚC và SAU mọi yêu cầu. CORSMiddleware thêm header cho phép CORS.
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    # VÌ SAO CẦN CORS: trình duyệt có luật an toàn "same-origin": trang ở http://localhost:5173
    #   KHÔNG được đọc trả lời từ http://127.0.0.1:8000 (khác địa chỉ/cổng), TRỪ KHI API trả header
    #   Access-Control-Allow-Origin: http://localhost:5173. Luật này chặn trang lạ (web lừa đảo)
    #   dùng trình duyệt của bạn để đọc dữ liệu của trang khác.
    #   Chú ý: CORS là luật của TRÌNH DUYỆT. curl hay Python gọi API thì không bị chặn.
    # settings.cors_origins: đọc từ .env, ví dụ "http://localhost:5173, https://shop.vercel.app".
    # .split(","): cắt theo dấu phẩy → ["http://localhost:5173", " https://shop.vercel.app"].
    # o.strip(): bỏ dấu cách thừa → "https://shop.vercel.app". Thiếu strip thì " https://..." không
    #   khớp, trang trên Vercel bị chặn.
    # `[... for o in ...]`: list comprehension = vòng for tạo ra list mới, viết trên một dòng.
    # Không dùng "*" (cho mọi trang): để trang lạ không gọi được API bằng trình duyệt của khách.
    allow_methods=["*"],
    # Cho phép mọi kiểu yêu cầu (GET, POST...).
    allow_headers=["*"],
    # Cho phép mọi header, quan trọng nhất là Authorization (gửi token). Thiếu cái này thì
    #   trình duyệt chặn ngay ở bước hỏi trước (preflight OPTIONS), lời gọi /auth/me không đi được.
)


@app.get("/health")
# Decorator: dòng @... gắn hàm bên dưới vào đường dẫn GET /health.
#   Khi có yêu cầu GET /health, FastAPI gọi hàm health(). (Java: @GetMapping("/health").)
def health(session: SessionDep):
    # session: FastAPI TỰ tạo và truyền vào (vì kiểu là SessionDep). Mình không gọi health() bằng tay.
    """Used by humans, tests, Docker and monitoring: is the API alive, and can it reach the database?"""
    session.exec(
        select(1)
    )  # cheapest possible question; if the database is down this raises -> 500
    # Hỏi database câu rẻ nhất: SELECT 1. Database tắt → câu này ném lỗi → FastAPI trả 500.
    #   Nhờ vậy /health trả ok nghĩa là CẢ API lẫn database đều sống. Render dùng đường này để
    #   biết app còn sống không.
    return {
        "status": "ok",
        "database": "ok",
        "commit": os.environ.get("RENDER_GIT_COMMIT", "local"),
        # Render tự đặt RENDER_GIT_COMMIT = mã commit đang chạy.
        # Máy bạn và máy CI không có biến này → .get trả giá trị mặc định "local".
    }
    # Trả dict Python. FastAPI tự đổi thành JSON: {"status":"ok","database":"ok"}, mã 200.


# New routers are plugged in here, for example:
# from app.routes import products
# app.include_router(products.router)
# (Ghi chú mẫu cũ: muốn thêm nhóm đường dẫn mới thì import file routes mới rồi include_router.)
