# =====================================================================================
# MỘT CHỖ DUY NHẤT nói chuyện với MoMo (SHOP-031).
#   sign()           : ký HMAC-SHA256 (dùng cho cả tạo giao dịch lẫn kiểm IPN ở Task D)
#   create_payment() : gửi yêu cầu tạo giao dịch, trả về payUrl
# Test thay httpx.post bằng hàm giả → không bao giờ gọi MoMo thật khi chạy pytest.
# Định dạng lấy từ code mẫu chính thức: github.com/momo-wallet/payment/blob/master/python/MoMo.py
# =====================================================================================

import hashlib  # thư viện băm có sẵn (thuật toán sha256)
import hmac  # HMAC có sẵn: băm "chuỗi + khóa bí mật"
import uuid  # tạo mã ngẫu nhiên không trùng (requestId)

import httpx  # gọi HTTP từ code (như Postman)

from app.config import settings  # đọc key MoMo từ .env (Task A)
from app.errors import BadGateway  # lỗi 502 thêm ở bước B2


def sign(raw: str, secret_key: str) -> str:
    return hmac.new(secret_key.encode(), raw.encode(), hashlib.sha256).hexdigest()
    # secret_key.encode(): chữ → bytes (HMAC chỉ làm việc với bytes). KHÓA đứng trước.
    # raw.encode(): chuỗi ký → bytes. CHUỖI đứng sau.
    # hashlib.sha256: chọn thuật toán. .hexdigest(): ra 64 ký tự 0-9a-f.


def create_payment(
    momo_order_id: str, amount: int, order_info: str, redirect_url: str, ipn_url: str
) -> str:
    # Trả về payUrl. Mọi lỗi (mạng, timeout, MoMo từ chối) → raise BadGateway.
    request_id = uuid.uuid4().hex
    # Mã của LẦN GỌI này, ví dụ "3f9a...". Mỗi lần gọi một mã mới.
    request_type = "payWithMethod"
    # Kiểu thanh toán: trả bằng ví MoMo (quét QR).
    extra_data = ""
    # Shop không gửi dữ liệu thêm. Vẫn phải có trong chuỗi ký (dạng rỗng).

    raw = (
        f"accessKey={settings.momo_access_key}"
        f"&amount={amount}"
        f"&extraData={extra_data}"
        f"&ipnUrl={ipn_url}"
        f"&orderId={momo_order_id}"
        f"&orderInfo={order_info}"
        f"&partnerCode={settings.momo_partner_code}"
        f"&redirectUrl={redirect_url}"
        f"&requestId={request_id}"
        f"&requestType={request_type}"
    )
    # Chuỗi ký: 10 trường, ĐÚNG thứ tự bảng chữ cái như MoMo quy định (lý thuyết 1.3).
    # Python tự nối các f-string đứng cạnh nhau trong ngoặc thành một chuỗi dài.

    body = {
        "partnerCode": settings.momo_partner_code,
        "partnerName": "Shop",
        # Tên shop hiện trên trang MoMo.
        "storeId": "Shop",
        # Mã cửa hàng (shop chỉ có một cửa hàng).
        "requestId": request_id,
        "amount": amount,
        # Số nguyên VND (Task C đổi từ order.total).
        "orderId": momo_order_id,
        "orderInfo": order_info,
        "redirectUrl": redirect_url,
        "ipnUrl": ipn_url,
        "lang": "vi",
        "extraData": extra_data,
        "requestType": request_type,
        "signature": sign(raw, settings.momo_secret_key),
        # Chữ ký của chuỗi raw, ký bằng secretKey. accessKey KHÔNG gửi trong body,
        #  nó chỉ nằm trong chuỗi ký (MoMo tự biết accessKey của partnerCode này).
    }

    try:
        response = httpx.post(settings.momo_endpoint, json=body, timeout=10)
        # Gửi POST tới https://test-payment.momo.vn/v2/gateway/api/create.
        # timeout=10: MoMo treo quá 10 giây thì bỏ, không treo request của khách.
        data = response.json()
        # Đọc JSON trả về thành dict, ví dụ {"resultCode": 0, "payUrl": "...", ...}.
    except (httpx.HTTPError, ValueError) as e:
        raise BadGateway("MoMo is unreachable") from e
        # HTTPError: mất mạng, timeout, không kết nối được.
        # ValueError: MoMo trả về thứ không phải JSON (ví dụ trang HTML báo lỗi).
        # "from e": giữ lỗi gốc trong log để biết chính xác lý do.
    if data.get("resultCode") != 0:
        raise BadGateway(f"MoMo error: {data.get('message')}")
        # MoMo trả lời nhưng từ chối (sai chữ ký, sai số tiền...). message nói lý do.
    return data["payUrl"]
    # Link trang trả tiền có QR. Task C gán nó vào pay_url của đơn.
