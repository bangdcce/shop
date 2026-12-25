# Luật về sản phẩm: lọc danh sách, tìm một món, thêm món.
from decimal import Decimal

from sqlmodel import Session, select

from app.errors import BadRequest, NotFound
from app.models import Product
from app.schemas.product import ProductIn


def list_products(
    session: Session,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    in_stock: bool = False,
    q: str | None = None,
    sort: str = "price_asc",
) -> list[Product]:
    # None = người dùng không lọc theo ô đó.
    if min_price is not None and max_price is not None and max_price < min_price:
        raise BadRequest("min_price must be <= max_price")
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
    if in_stock:
        query = query.where(Product.stock > 0)
        # Thêm: AND stock > 0 (bỏ món hết hàng).

    if q is not None and q.strip():
        query = query.where(Product.name.icontains(q.strip(), autoescape=True))
        # QA-practice: icontains = ILIKE '%chữ%' (không phân biệt hoa thường).
        #   strip(): "  mug  " tìm như "mug"; toàn khoảng trắng → bỏ qua, như không nhập.
        #   autoescape=True: gõ "%" hay "_" thì tìm đúng ký tự đó, không thành ký tự đại diện.

    order = {
        "price_asc": (Product.price, Product.id),
        "price_desc": (Product.price.desc(), Product.id),
        "name_asc": (Product.name, Product.id),
    }[sort]
    # Product.id đứng sau làm "luật phụ": 2 món cùng giá luôn ra cùng một thứ tự mỗi lần tải.
    query = query.order_by(*order)
    # ORDER BY price, id: rẻ nhất trước; hai món cùng giá thì xếp theo id, để thứ tự luôn cố định.
    #   Không có ORDER BY thì database trả thứ tự tùy ý, mỗi lần một khác, test dễ lúc xanh lúc đỏ.
    return list(session.exec(query).all())
    # CHẠY câu SQL, lấy mọi dòng → list các Product.


def get_product(session: Session, product_id: int) -> Product:
    product = session.get(Product, product_id)
    # Tìm theo khóa chính: SELECT * FROM product WHERE id = 2. Không có → None.
    if product is None:
        raise NotFound("Product not found")
        # → 404. Frontend hiện "Không tìm thấy sản phẩm".
    return product


def create_product(session: Session, data: ProductIn) -> Product:
    product = Product.model_validate(data)
    # Đổi ProductIn (dữ liệu từ mạng) thành Product (dòng của bảng), id = None.
    session.add(product)
    # Đưa vào danh sách sẽ lưu.
    session.commit()
    # Ghi thật: INSERT INTO product ...
    session.refresh(product)
    # Đọc lại để có id database vừa đánh.
    return product
