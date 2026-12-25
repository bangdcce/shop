# Tính tiền một đơn: tạm tính → giảm giá (mã coupon) → phí ship → tổng.
# Tách riêng file này vì cả "xem trước giá" (POST /orders/quote) lẫn "tạo đơn" (POST /orders)
# đều cần CÙNG một luật; viết 2 chỗ thì sớm muộn sẽ lệch nhau.
# Luật đầy đủ cho tester đọc: docs/qa-practice-spec.md, mục 3.

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from app.errors import BadRequest

FREE_SHIP_FROM = Decimal("50.00")
# Tạm tính (trước giảm giá) từ 50.00 trở lên → miễn phí ship.
SHIPPING_FEE = Decimal("3.00")
# Dưới 50.00 → phí ship cố định 3.00.
CENT = Decimal("0.01")
# Làm tròn đến 2 chữ số thập phân (xu).

EXPIRED_CODES = {"EXPIRED24"}
# Mã từng có nhưng đã hết hạn: báo "Coupon expired", khác với mã không tồn tại.


@dataclass
class Price:
    # Kết quả tính tiền: trả về cho cả quote lẫn create_order.
    subtotal: Decimal
    # Tổng (đơn giá × số lượng) của mọi dòng, CHƯA giảm, CHƯA ship.
    discount: Decimal
    # Số tiền được giảm nhờ coupon (0 nếu không có).
    shipping_fee: Decimal
    # Phí ship sau khi xét FREESHIP và mốc 50.00.
    total: Decimal
    # = subtotal - discount + shipping_fee.
    coupon_code: str | None
    # Mã đã chuẩn hoá (viết hoa, bỏ khoảng trắng 2 đầu), hoặc None.


def normalize_code(code: str | None) -> str | None:
    # " save10 " → "SAVE10"; chuỗi rỗng / toàn khoảng trắng → None (coi như không nhập mã).
    if code is None:
        return None
    code = code.strip().upper()
    return code or None


def calculate(subtotal: Decimal, coupon_code: str | None) -> Price:
    code = normalize_code(coupon_code)
    discount = Decimal("0.00")
    shipping = Decimal("0.00") if subtotal >= FREE_SHIP_FROM else SHIPPING_FEE
    # Mốc ship xét trên TẠM TÍNH (trước giảm giá): 52.00 dùng FLAT5 vẫn được free ship.

    if code is None:
        pass
        # Không có mã: chỉ có phí ship.
    elif code in EXPIRED_CODES:
        raise BadRequest("Coupon expired")
    elif code == "SAVE10":
        # Giảm 10% tạm tính, cần tạm tính >= 20.00, giảm tối đa 10.00.
        if subtotal < Decimal("20.00"):
            raise BadRequest("SAVE10 needs a subtotal of at least 20.00")
        discount = min((subtotal * Decimal("0.10")).quantize(CENT, ROUND_HALF_UP), Decimal("10.00"))
        # quantize + ROUND_HALF_UP: 10% của 25.25 = 2.525 → làm tròn lên 2.53.
    elif code == "FLAT5":
        # Giảm thẳng 5.00, cần tạm tính >= 30.00.
        if subtotal < Decimal("30.00"):
            raise BadRequest("FLAT5 needs a subtotal of at least 30.00")
        discount = Decimal("5.00")
    elif code == "FREESHIP":
        # Miễn phí ship, không cần mức tối thiểu.
        shipping = Decimal("0.00")
    else:
        raise BadRequest("Invalid coupon")
        # Mã không có trong danh sách.

    total = subtotal - discount + shipping
    return Price(subtotal, discount, shipping, total, code)
