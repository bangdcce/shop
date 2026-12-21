# =====================================================================================
# BỐI CẢNH (SHOP-030): đặt hàng từ giỏ. 3 đường dẫn, đều cần đăng nhập (token):
#   POST /orders          → tạo đơn từ giỏ | 401 chưa đăng nhập | 404 món không có
#                           | 409 hết hàng | 422 dữ liệu sai | 501 momo chưa làm
#   GET  /orders/mine     → danh sách đơn CỦA TÔI (mới nhất trước)
#   GET  /orders/{id}     → 1 đơn của tôi | 404 nếu không có HOẶC là đơn của người khác
#
# Dòng chảy khi khách bấm "Đặt hàng" (frontend Cart.tsx):
#   Cart.tsx ──POST /orders {items, payment_method}──▶ create_order()
#     1. khóa các dòng product liên quan (FOR UPDATE) để 2 người mua cùng lúc không bán quá kho
#     2. với từng món: kiểm còn hàng, lấy GIÁ TỪ DATABASE, trừ kho
#     3. tạo 1 dòng orders + N dòng order_items, tính total
#     4. commit (lưu tất cả CÙNG LÚC) → trả OrderOut, mã 201
#   Cart.tsx nhận id đơn → chuyển sang /orders/{id}
#
# CHỖ CẮM MOMO: tìm chữ "MOMO" trong file này.
# =====================================================================================

from decimal import Decimal

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, select

from app.db import SessionDep
from app.models import Order, OrderIn, OrderItem, OrderItemOut, OrderOut, Product
from app.security import CurrentUser

router = APIRouter(prefix="/orders", tags=["orders"])


def to_out(order: Order, session: Session) -> OrderOut:
    # Gói 1 đơn + các dòng món của nó thành JSON trả về.
    items = session.exec(
        select(OrderItem).where(OrderItem.order_id == order.id).order_by(OrderItem.id)
    ).all()
    # SELECT * FROM order_items WHERE order_id = <id đơn> ORDER BY id.
    return OrderOut(
        id=order.id,
        total=order.total,
        payment_method=order.payment_method,
        status=order.status,
        created_at=order.created_at,
        items=[
            OrderItemOut(
                product_id=i.product_id,
                name=i.name,
                unit_price=i.unit_price,
                quantity=i.quantity,
            )
            for i in items
        ],
    )


@router.post("", status_code=201)
def create_order(data: OrderIn, session: SessionDep, user: CurrentUser) -> OrderOut:
    # data: body JSON đã được Pydantic kiểm (giỏ không rỗng, số lượng 1..99, method cash|momo).
    # user: người đang đăng nhập (không có token → 401 trước khi hàm chạy).

    if data.payment_method == "momo":
        raise HTTPException(501, "MoMo payment is not implemented yet")
        # MOMO (bước 0): xóa 2 dòng này khi bạn làm ticket MoMo.
        # 501 Not Implemented = "server hiểu yêu cầu nhưng chưa làm tính năng này".
        # Đặt ở ĐẦU hàm: chưa trừ kho, chưa tạo đơn → không để lại rác trong database.

    quantities: dict[int, int] = {}
    for item in data.items:
        quantities[item.product_id] = quantities.get(item.product_id, 0) + item.quantity
    # Gộp dòng trùng: giỏ gửi [{id 1, sl 2}, {id 1, sl 3}] → {1: 5}.
    # Thiếu bước này: mỗi dòng kiểm kho riêng (2 ≤ 10, 3 ≤ 10) nhưng tổng 5 mới là số thật cần trừ.

    products = session.exec(
        select(Product).where(Product.id.in_(quantities)).with_for_update()
    ).all()
    # SELECT * FROM product WHERE id IN (1, 3) FOR UPDATE
    # FOR UPDATE = KHÓA các dòng này tới lúc commit. Người thứ 2 mua cùng món phải CHỜ.
    #   Không khóa: kho còn 1, A và B cùng đọc "còn 1", cùng trừ → bán 2 cái, kho thành -1.
    by_id = {p.id: p for p in products}
    # Đổi list thành dict {id: Product} để tra nhanh theo id.

    total = Decimal(0)
    lines: list[OrderItem] = []
    for product_id, qty in quantities.items():
        product = by_id.get(product_id)
        if product is None:
            raise HTTPException(404, f"Product {product_id} not found")
            # Món đã bị xóa (hoặc ai đó gửi id bậy).
            # raise ở đây = chưa commit → mọi thay đổi trước đó trong phiên bị bỏ (rollback).
        if product.stock < qty:
            raise HTTPException(409, f"Not enough stock for {product.name}")
            # 409 Conflict: yêu cầu hợp lệ nhưng XUNG ĐỘT với trạng thái hiện tại (kho không đủ).
        product.stock -= qty
        # Trừ kho ngay khi đặt (giữ hàng cho khách). Hủy đơn thì phải cộng lại (ticket sau).
        total += product.price * qty
        # GIÁ LẤY TỪ DATABASE (product.price), nhân số lượng. Ví dụ 12.50 × 2 = 25.00.
        lines.append(
            OrderItem(
                order_id=0,
                product_id=product.id,
                name=product.name,
                unit_price=product.price,
                quantity=qty,
            )
        )
        # order_id=0 tạm thời: đơn chưa có id. Sẽ gán id thật ở dưới.

    order = Order(user_id=user.id, total=total, payment_method=data.payment_method)
    session.add(order)
    session.flush()
    # flush: gửi INSERT xuống database NHƯNG CHƯA commit → database đánh id cho đơn.
    #   Cần id này để gắn vào từng order_item.
    for line in lines:
        line.order_id = order.id
    session.add_all(lines)
    session.commit()
    # COMMIT: trừ kho + đơn + các dòng món được lưu CÙNG LÚC (1 transaction).
    #   Lỗi giữa chừng → không cái nào được lưu → không có chuyện trừ kho mà không có đơn.
    session.refresh(order)

    result = to_out(order, session)
    # MOMO (bước 1): nếu data.payment_method == "momo" thì ở đây gọi API MoMo tạo giao dịch
    #   (orderId = order.id, amount = order.total), lấy payUrl, gán result.pay_url = payUrl.
    #   Frontend thấy pay_url thì chuyển khách sang trang MoMo.
    return result


@router.get("/mine")
def my_orders(session: SessionDep, user: CurrentUser) -> list[OrderOut]:
    # Đặt TRƯỚC "/{order_id}": FastAPI so đường dẫn từ trên xuống. Nếu "/{order_id}" đứng trước
    #   thì "/mine" bị hiểu là order_id = "mine" → 422 (không phải số).
    orders = session.exec(
        select(Order).where(Order.user_id == user.id).order_by(Order.id.desc())
    ).all()
    # Chỉ đơn của người đang đăng nhập, đơn mới nhất lên đầu.
    return [to_out(o, session) for o in orders]


@router.get("/{order_id}")
def get_order(order_id: int, session: SessionDep, user: CurrentUser) -> OrderOut:
    order = session.get(Order, order_id)
    if order is None or order.user_id != user.id:
        raise HTTPException(404, "Order not found")
        # Đơn của người khác cũng trả 404 (không phải 403): 403 sẽ tiết lộ "đơn số này CÓ tồn tại",
        #   kẻ gian đoán dần id để biết shop có bao nhiêu đơn. Lỗi kiểu này tên là IDOR.
    return to_out(order, session)
