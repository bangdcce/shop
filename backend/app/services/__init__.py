# =====================================================================================
# TẦNG SERVICE: "luật của shop" + nói chuyện với database. Không biết gì về HTTP.
#   auth_service.py → đăng ký, đăng nhập     product_service.py → lọc, xem, thêm món
#   order_service.py → đặt hàng, xem đơn
#
# Ba tầng, mỗi tầng một việc (một yêu cầu đi qua theo thứ tự):
#   routes/   (controller) : đọc HTTP vào (path, query, body, token) → gọi service → trả HTTP ra
#   services/ (service)    : kiểm luật, tính toán, đọc/ghi database → trả object hoặc ném lỗi AppError
#   models/ + schemas/     : hình dạng dữ liệu (bảng / JSON), không chứa logic
#
# Quy ước: hàm service nhận `session` làm tham số đầu tiên (do route truyền vào), không tự mở
#   session. Nhờ vậy test và script cũng gọi được service với session của riêng chúng.
# (Java/Spring: @Service.)
# =====================================================================================
