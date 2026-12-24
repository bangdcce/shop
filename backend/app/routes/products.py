# =====================================================================================
# TẦNG ROUTE (controller) cho sản phẩm: chỉ đọc HTTP vào → gọi product_service → trả kết quả.
#   GET  /products?min_price=5&max_price=7&in_stock=true → danh sách (ai cũng xem được)
#        QA-practice: thêm &q=mug (tìm tên) &sort=price_asc|price_desc|name_asc
#   GET  /products/2                                     → một món | 404 không có | 422 id không phải số
#   POST /products   (chỉ admin, cần token)              → thêm món | 401 | 403 | 422
# Luật lọc, tìm, lưu nằm ở app/services/product_service.py.
#
# FastAPI đọc dữ liệu từ đâu, nhìn vào tham số của hàm:
#   - tên có trong đường dẫn {product_id}   → lấy từ đường dẫn (/products/2)
#   - kiểu đơn giản (Decimal, bool, int)     → lấy từ query (?min_price=5)
#   - kiểu BaseModel (ProductIn)             → lấy từ body JSON
#   - kiểu Depends (SessionDep, AdminUser)   → FastAPI tự tạo
# =====================================================================================
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Query

from app.db import SessionDep
from app.models import Product
from app.schemas.product import ProductIn
from app.security import AdminUser
from app.services import product_service

router = APIRouter(prefix="/products", tags=["products"])
# Mọi đường dẫn trong file có "/products" ở đầu.


@router.get("")
# GET /products (chuỗi rỗng "" = đúng tiền tố /products, không thêm gì).
def list_products(
    session: SessionDep,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    in_stock: bool = False,
    q: str | None = Query(default=None, max_length=50),
    # QA-practice: tìm theo tên (không phân biệt hoa thường). Dài hơn 50 ký tự → 422.
    sort: Literal["price_asc", "price_desc", "name_asc"] = "price_asc",
    # QA-practice: thứ tự sắp xếp. Chữ khác 3 giá trị này → 422.
) -> list[Product]:
    # min_price, max_price: lấy từ ?min_price=5. Không có trên URL → None (không lọc).
    #   FastAPI đổi chữ "5" thành Decimal("5"). Chữ "abc" hoặc rỗng → 422 trước khi hàm chạy.
    #   Vì vậy frontend không được gửi ô trống (?min_price=) (SHOP-013 AC3).
    # in_stock: ?in_stock=true → True. Không có → False. ("yes", "1", "on" cũng thành True.)
    return product_service.list_products(session, min_price, max_price, in_stock, q, sort)


@router.get("/{product_id}")
# GET /products/2. {product_id} = chỗ trống trên đường dẫn.
def get_product_by_id(product_id: int, session: SessionDep) -> Product:
    # product_id: int → FastAPI đổi "2" thành 2. "abc" → 422 (đó là lý do /products/abc ra 422).
    return product_service.get_product(session, product_id)
    # → {"id":2,"name":"Coffee mug","price":"7.00","stock":0}


@router.post("", status_code=201)
# POST /products. 201 = đã tạo mới.
def add_product(data: ProductIn, session: SessionDep, admin: AdminUser) -> Product:
    # data: body JSON, kiểm theo ProductIn (tên không rỗng, giá > 0, kho >= 0). Sai → 422.
    # admin: AdminUser → phải có token (không có → 401) VÀ role phải là admin (khách → 403).
    #   Biến admin không dùng trong thân hàm. Nó có mặt để BẮT FastAPI chạy phần kiểm quyền.
    return product_service.create_product(session, data)
