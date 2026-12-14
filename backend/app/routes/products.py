# =====================================================================================
# BỐI CẢNH: 3 đường dẫn về sản phẩm:
#   GET  /products?min_price=5&max_price=7&in_stock=true → danh sách (ai cũng xem được)
#   GET  /products/2                                     → một món | 404 không có | 422 id không phải số
#   POST /products   (chỉ admin, cần token)              → thêm món | 401 | 403 | 422
# Frontend: ProductList.tsx gọi cái đầu, ProductDetail.tsx gọi cái thứ hai, SHOP-015 sẽ gọi cái thứ ba.
#
# FastAPI đọc dữ liệu từ đâu, nhìn vào tham số của hàm:
#   - tên có trong đường dẫn {product_id}   → lấy từ đường dẫn (/products/2)
#   - kiểu đơn giản (Decimal, bool, int)     → lấy từ query (?min_price=5)
#   - kiểu BaseModel (ProductIn)             → lấy từ body JSON
#   - kiểu Depends (SessionDep, AdminUser)   → FastAPI tự tạo
# =====================================================================================

# Tạo câu SELECT.
from decimal import Decimal

from fastapi import APIRouter, HTTPException

# APIRouter: nhóm đường dẫn. HTTPException: ném ra để trả mã lỗi.
from sqlmodel import select

# Số tiền chính xác.
from app.db import SessionDep

# Phiên database.
from app.models import Product, ProductIn

# Product = bảng; ProductIn = JSON admin gửi lên.
from app.security import AdminUser

# "Người gọi phải là admin".

router = APIRouter(prefix="/products", tags=["products"])
# Mọi đường dẫn trong file có "/products" ở đầu.


@router.get("")
# GET /products (chuỗi rỗng "" = đúng tiền tố /products, không thêm gì).
def list_products(
    session: SessionDep,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    in_stock: bool = False,
):
    # min_price, max_price: lấy từ ?min_price=5. Không có trên URL → None (không lọc).
    #   FastAPI đổi chữ "5" thành Decimal("5"). Chữ "abc" hoặc rỗng → 422 trước khi hàm chạy.
    #   Vì vậy frontend không được gửi ô trống (?min_price=) (SHOP-013 AC3).
    # in_stock: ?in_stock=true → True. Không có → False. ("yes", "1", "on" cũng thành True.)

    if min_price is not None and max_price is not None and max_price < min_price:
        raise HTTPException(400, "min_price must be <= max_price")
        # Cả hai có giá trị và ngược nhau (10 > 5) → 400. Đây là lỗi LOGIC, Pydantic không tự kiểm
        #   được (mỗi số riêng đều hợp lệ), nên mình tự kiểm.
    query = select(Product)
    # Bắt đầu câu: SELECT * FROM product. Chưa chạy, mới là "bản nháp".
    if min_price is not None:
        query = query.where(Product.price >= min_price)
        # Thêm: WHERE price >= 5. Chỉ thêm khi người dùng có lọc.
    if max_price is not None:
        query = query.where(Product.price <= max_price)
        # Thêm: AND price <= 7.
    if in_stock == True:
        query = query.where(Product.stock > 0)
        # Thêm: AND stock > 0 (bỏ món hết hàng).

    query = query.order_by(Product.price, Product.id)
    # ORDER BY price, id: rẻ nhất trước; hai món cùng giá thì xếp theo id, để thứ tự luôn cố định.
    #   Không có ORDER BY thì database trả thứ tự tùy ý, mỗi lần một khác, test dễ lúc xanh lúc đỏ.
    return session.exec(query).all()
    # CHẠY câu SQL, lấy mọi dòng → list các Product → FastAPI đổi thành mảng JSON.


@router.get("/{product_id}")
# GET /products/2. {product_id} = chỗ trống trên đường dẫn.
def get_product_by_id(product_id: int, session: SessionDep):
    # product_id: int → FastAPI đổi "2" thành 2. "abc" → 422 (đó là lý do /products/abc ra 422).
    product = session.get(Product, product_id)
    # Tìm theo khóa chính: SELECT * FROM product WHERE id = 2. Không có → None.
    if product is None:
        raise HTTPException(404, "Product not found")
        # 404 Not Found. Frontend hiện "Không tìm thấy sản phẩm".
    return product
    # → {"id":2,"name":"Coffee mug","price":"7.00","stock":0}


@router.post("", status_code=201)
# POST /products. 201 = đã tạo mới.
def add_product(data: ProductIn, session: SessionDep, admin: AdminUser):
    # data: body JSON, kiểm theo ProductIn (tên không rỗng, giá > 0, kho >= 0). Sai → 422.
    # admin: AdminUser → phải có token (không có → 401) VÀ role phải là admin (khách → 403).
    #   Biến admin không dùng trong thân hàm. Nó có mặt để BẮT FastAPI chạy phần kiểm quyền.
    product = Product.model_validate(data)
    # Đổi ProductIn (dữ liệu từ mạng) thành Product (dòng của bảng), id = None.
    session.add(product)
    # Đưa vào danh sách sẽ lưu.
    session.commit()
    # Ghi thật: INSERT INTO product ...
    session.refresh(product)
    # Đọc lại để có id database vừa đánh.
    return product
    # Trả món vừa tạo (có id), mã 201.
