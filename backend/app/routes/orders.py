# =====================================================================================
# TẦNG ROUTE (controller) cho đơn hàng (SHOP-030). 3 đường dẫn, đều cần đăng nhập (token):
#   POST /orders          → tạo đơn từ giỏ | 401 chưa đăng nhập | 404 món không có
#                           | 409 hết hàng | 422 dữ liệu sai | 501 momo chưa làm
#   GET  /orders/mine     → danh sách đơn CỦA TÔI (mới nhất trước)
#   GET  /orders/{id}     → 1 đơn của tôi | 404 nếu không có HOẶC là đơn của người khác
# QA-practice (24/12) thêm:
#   POST  /orders/quote        → xem trước tiền, KHÔNG cần đăng nhập | 400 mã sai | 404 | 409 | 422
#   POST  /orders/{id}/cancel  → khách huỷ đơn của mình (chỉ PENDING) | 404 | 409
#   GET   /orders              → admin: mọi đơn (?status=PAID để lọc) | 401 | 403
#   PATCH /orders/{id}/status  → admin đổi trạng thái theo luật | 404 | 409 sai thứ tự | 422 chữ lạ
# Luật đặt hàng (khóa kho, trừ kho, tính tiền) nằm ở app/services/order_service.py.
# =====================================================================================
from typing import Literal

from fastapi import APIRouter

from app.db import SessionDep
from app.schemas.order import OrderIn, OrderOut, QuoteIn, QuoteOut, StatusIn
from app.security import AdminUser, CurrentUser
from app.services import order_service

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("", status_code=201)
def create_order(data: OrderIn, session: SessionDep, user: CurrentUser) -> OrderOut:
    # user: người đang đăng nhập (không có token → 401 trước khi hàm chạy).
    return order_service.create_order(session, user, data)


@router.post("/quote")
def quote(data: QuoteIn, session: SessionDep) -> QuoteOut:
    # Không có CurrentUser: khách chưa đăng nhập vẫn xem được giỏ hàng có bao nhiêu tiền.
    return order_service.quote(session, data)


@router.get("")
def all_orders(
    session: SessionDep,
    admin: AdminUser,
    status: Literal["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED", "FAILED"] | None = None,
) -> list[OrderOut]:
    # admin: AdminUser → không phải admin thì 403 trước khi hàm chạy.
    return order_service.list_all_orders(session, status)


@router.get("/mine")
def my_orders(session: SessionDep, user: CurrentUser) -> list[OrderOut]:
    # Đặt TRƯỚC "/{order_id}": FastAPI so đường dẫn từ trên xuống. Nếu "/{order_id}" đứng trước
    #   thì "/mine" bị hiểu là order_id = "mine" → 422 (không phải số).
    return order_service.list_orders_of(session, user)


@router.get("/{order_id}")
def get_order(order_id: int, session: SessionDep, user: CurrentUser) -> OrderOut:
    return order_service.get_order_of(session, user, order_id)


@router.post("/{order_id}/cancel")
def cancel_order(order_id: int, session: SessionDep, user: CurrentUser) -> OrderOut:
    return order_service.cancel_my_order(session, user, order_id)


@router.patch("/{order_id}/status")
def change_status(order_id: int, data: StatusIn, session: SessionDep, admin: AdminUser) -> OrderOut:
    return order_service.change_status(session, order_id, data.status)
