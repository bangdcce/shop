# =====================================================================================
# Luật về đơn hàng (SHOP-030): đặt hàng từ giỏ, xem đơn của tôi.
#
# Dòng chảy khi khách bấm "Đặt hàng" (frontend Cart.tsx):
#   Cart.tsx ──POST /orders {items, payment_method}──▶ routes/orders.py ──▶ create_order() ở đây
#     1. khóa các dòng product liên quan (FOR UPDATE) để 2 người mua cùng lúc không bán quá kho
#     2. với từng món: kiểm còn hàng, lấy GIÁ TỪ DATABASE, trừ kho
#     3. tạo 1 dòng orders + N dòng order_items, tính total
#     4. commit (lưu tất cả CÙNG LÚC) → trả OrderOut
#
# CHỖ CẮM MOMO: tìm chữ "MOMO" trong file này.
# =====================================================================================
from decimal import Decimal

from sqlmodel import Session, select

from app.errors import Conflict, NotFound, NotImplementedYet
from app.models import Order, OrderItem, Product, User
from app.schemas.order import OrderIn, OrderItemOut, OrderOut


def to_out(session: Session, order: Order) -> OrderOut:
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


def create_order(session: Session, user: User, data: OrderIn) -> OrderOut:
    # data: body JSON đã được Pydantic kiểm (giỏ không rỗng, số lượng 1..99, method cash|momo).
    # user: người đang đăng nhập (route đã kiểm token).

    if data.payment_method == "momo":
        raise NotImplementedYet("MoMo payment is not implemented yet")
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
            raise NotFound(f"Product {product_id} not found")
            # Món đã bị xóa (hoặc ai đó gửi id bậy).
            # Ném lỗi ở đây = chưa commit → khi session đóng, mọi thay đổi trước đó bị bỏ (rollback).
        if product.stock < qty:
            raise Conflict(f"Not enough stock for {product.name}")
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

    result = to_out(session, order)
    # MOMO (bước 1): nếu data.payment_method == "momo" thì ở đây gọi API MoMo tạo giao dịch
    #   (orderId = order.id, amount = order.total), lấy payUrl, gán result.pay_url = payUrl.
    #   Frontend thấy pay_url thì chuyển khách sang trang MoMo.
    return result


def list_orders_of(session: Session, user: User) -> list[OrderOut]:
    orders = session.exec(
        select(Order).where(Order.user_id == user.id).order_by(Order.id.desc())
    ).all()
    # Chỉ đơn của người đang đăng nhập, đơn mới nhất lên đầu.
    return [to_out(session, o) for o in orders]


def get_order_of(session: Session, user: User, order_id: int) -> OrderOut:
    order = session.get(Order, order_id)
    if order is None or order.user_id != user.id:
        raise NotFound("Order not found")
        # Đơn của người khác cũng trả 404 (không phải 403): 403 sẽ tiết lộ "đơn số này CÓ tồn tại",
        #   kẻ gian đoán dần id để biết shop có bao nhiêu đơn. Lỗi kiểu này tên là IDOR.
    return to_out(session, order)
