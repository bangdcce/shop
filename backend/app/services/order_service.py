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
#
# QA-practice (24/12): thêm
#   - quote(): xem trước tiền (tạm tính, giảm giá, ship) dùng chung luật với create_order (services/pricing.py)
#   - change_status() + cancel_my_order(): luật chuyển trạng thái (bảng TRANSITIONS) và huỷ đơn trả hàng về kho
#   - list_all_orders(): danh sách mọi đơn cho admin
# =====================================================================================
from decimal import Decimal

from sqlmodel import Session, select

from app.errors import Conflict, NotFound, NotImplementedYet
from app.models import Order, OrderItem, Product, User
from app.schemas.order import (
    CartItemIn,
    OrderIn,
    OrderItemOut,
    OrderOut,
    QuoteIn,
    QuoteOut,
)
from app.services import pricing

TRANSITIONS: dict[str, set[str]] = {
    # Trạng thái hiện tại → các trạng thái ĐƯỢC PHÉP chuyển tới (admin).
    "PENDING": {"PAID", "CANCELLED"},
    # Vừa đặt: admin xác nhận đã thu tiền (PAID) hoặc huỷ.
    "PAID": {"SHIPPED", "CANCELLED"},
    # Đã thu tiền: giao cho shipper, hoặc huỷ (hoàn tiền ngoài hệ thống).
    "SHIPPED": {"DELIVERED"},
    # Đang giao: chỉ có thể thành đã giao. Hàng đã rời kho nên KHÔNG huỷ được nữa.
    "DELIVERED": set(),
    "CANCELLED": set(),
    "FAILED": set(),
    # 3 trạng thái cuối (terminal): không đi tiếp đâu được. FAILED để dành cho MoMo.
}
CUSTOMER_CAN_CANCEL_FROM = {"PENDING"}
# Khách tự huỷ chỉ khi đơn còn PENDING. Từ PAID trở đi phải nhờ admin.


def to_out(session: Session, order: Order) -> OrderOut:
    # Gói 1 đơn + các dòng món của nó thành JSON trả về.
    items = session.exec(
        select(OrderItem).where(OrderItem.order_id == order.id).order_by(OrderItem.id)
    ).all()
    # SELECT * FROM order_items WHERE order_id = <id đơn> ORDER BY id.
    return OrderOut(
        id=order.id,
        subtotal=order.subtotal,
        discount=order.discount,
        shipping_fee=order.shipping_fee,
        coupon_code=order.coupon_code,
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

    price = pricing.calculate(total, data.coupon_code)
    # QA-practice: tính giảm giá + ship từ tạm tính. Mã sai → BadRequest 400 ngay đây,
    #   trước commit → kho vừa trừ ở trên bị bỏ (rollback), không có đơn rác.
    order = Order(
        user_id=user.id,
        subtotal=price.subtotal,
        discount=price.discount,
        shipping_fee=price.shipping_fee,
        coupon_code=price.coupon_code,
        total=price.total,
        payment_method=data.payment_method,
    )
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


def _subtotal(session: Session, items: list[CartItemIn]) -> Decimal:
    # Tạm tính cho quote: giống vòng lặp trong create_order nhưng CHỈ ĐỌC (không khoá, không trừ kho).
    quantities: dict[int, int] = {}
    for item in items:
        quantities[item.product_id] = quantities.get(item.product_id, 0) + item.quantity
    products = {p.id: p for p in session.exec(select(Product).where(Product.id.in_(quantities))).all()}
    subtotal = Decimal(0)
    for product_id, qty in quantities.items():
        product = products.get(product_id)
        if product is None:
            raise NotFound(f"Product {product_id} not found")
        if product.stock < qty:
            raise Conflict(f"Not enough stock for {product.name}")
        subtotal += product.price * qty
    return subtotal


def quote(session: Session, data: QuoteIn) -> QuoteOut:
    # POST /orders/quote: giỏ hàng gọi mỗi khi đổi số lượng / bấm "Áp dụng" mã → hiện bảng tiền.
    price = pricing.calculate(_subtotal(session, data.items), data.coupon_code)
    return QuoteOut(
        subtotal=price.subtotal,
        discount=price.discount,
        shipping_fee=price.shipping_fee,
        total=price.total,
        coupon_code=price.coupon_code,
    )


def _restock(session: Session, order: Order) -> None:
    # Huỷ đơn → cộng số lượng từng món trả lại kho.
    items = session.exec(select(OrderItem).where(OrderItem.order_id == order.id)).all()
    for item in items:
        product = session.get(Product, item.product_id, with_for_update=True)
        # Khoá dòng product (giống lúc đặt) để không đụng với người đang mua cùng lúc.
        if product is not None:
            product.stock += item.quantity


def _move(session: Session, order: Order, new_status: str) -> None:
    # Đổi trạng thái theo bảng TRANSITIONS; huỷ thì trả kho. Commit luôn ở đây.
    allowed = TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise Conflict(f"Cannot change status from {order.status} to {new_status}")
        # 409: yêu cầu đúng định dạng nhưng xung đột với trạng thái hiện tại của đơn.
    if new_status == "CANCELLED":
        _restock(session, order)
    order.status = new_status
    session.add(order)
    session.commit()
    session.refresh(order)


def change_status(session: Session, order_id: int, new_status: str) -> OrderOut:
    # PATCH /orders/{id}/status: chỉ admin (route đã kiểm quyền).
    order = session.get(Order, order_id)
    if order is None:
        raise NotFound("Order not found")
    _move(session, order, new_status)
    return to_out(session, order)


def cancel_my_order(session: Session, user: User, order_id: int) -> OrderOut:
    # POST /orders/{id}/cancel: khách tự huỷ đơn CỦA MÌNH, chỉ khi còn PENDING.
    order = session.get(Order, order_id)
    if order is None or order.user_id != user.id:
        raise NotFound("Order not found")
        # Đơn người khác: 404 như get_order_of (chống IDOR).
    if order.status not in CUSTOMER_CAN_CANCEL_FROM:
        raise Conflict(f"Cannot cancel an order in status {order.status}")
    _move(session, order, "CANCELLED")
    return to_out(session, order)


def list_all_orders(session: Session, status: str | None = None) -> list[OrderOut]:
    # GET /orders (admin): mọi đơn, mới nhất trước; lọc theo ?status=PAID nếu có.
    query = select(Order, User.email).join(User, User.id == Order.user_id).order_by(Order.id.desc())
    if status:
        query = query.where(Order.status == status)
    result = []
    for order, email in session.exec(query).all():
        out = to_out(session, order)
        out.user_email = email
        result.append(out)
    return result
