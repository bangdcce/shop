# =====================================================================================
# LỖI NGHIỆP VỤ: service ném các lỗi này, KHÔNG ném HTTPException.
#
# Vì sao: service là tầng "luật của shop" (kho không đủ thì không bán, email trùng thì không cho
#   đăng ký). Luật đó không dính gì tới HTTP. Nếu service ném HTTPException thì nó bị buộc vào
#   FastAPI: sau này gọi service từ script, từ job chạy nền, hay từ code IPN MoMo đều phải kéo
#   FastAPI theo.
#
# Dòng chảy khi có lỗi:
#   order_service.create_order() ném OutOfStock("Not enough stock for Mug")
#     → lỗi bay lên qua routes/orders.py (route không cần try/except)
#     → main.py có handler cho AppError → đổi thành HTTP 409 {"detail": "Not enough stock for Mug"}
# JSON trả về GIỐNG HỆT HTTPException trước đây ({"detail": ...}), nên frontend và test không đổi.
# (Java/Spring: custom exception + @ControllerAdvice / @ExceptionHandler.)
# =====================================================================================


class AppError(Exception):
    # Lớp cha của mọi lỗi nghiệp vụ. Mỗi lớp con chỉ khác nhau ở mã HTTP.
    status_code = 400

    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail
        # detail: câu báo lỗi gửi cho người gọi API, ví dụ "Product not found".


class BadRequest(AppError):
    status_code = 400
    # Dữ liệu từng ô hợp lệ nhưng ghép lại vô lý (min_price > max_price).


class Unauthorized(AppError):
    status_code = 401
    # Sai email hoặc mật khẩu.


class NotFound(AppError):
    status_code = 404
    # Không có (hoặc có nhưng không phải của bạn: xem order_service.get_order_of).


class Conflict(AppError):
    status_code = 409
    # Xung đột với dữ liệu đang có: email đã đăng ký, kho không đủ.


class NotImplementedYet(AppError):
    status_code = 501
    # Tính năng chưa làm (MoMo).


class BadGateway(AppError):
    status_code = 502
    # 502 = server phía sau (MoMo) lỗi / timeout / từ chối. Không phải lỗi của khách, cũng không phải bug shop.
