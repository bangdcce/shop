import httpx
import pytest

from app.config import settings
from app.errors import BadGateway
from app.services import momo  # cả module: để monkeypatch momo.httpx


def test_sign_known_vector():
    assert momo.sign("The quick brown fox jumps over the lazy dog", "key") == (
        "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"
    )
    # Bộ số chuẩn của HMAC-SHA256 (Wikipedia). Sai = đảo vị trí khóa/chuỗi, hoặc dùng sai thuật toán.


class FakeResponse:
    # Response giả: chỉ cần có .json() giống response thật của httpx
    def __init__(self, data):
        self._data = data

    def json(self):
        return self._data


@pytest.fixture
def fake_keys(monkeypatch):
    # Thay key thật trong .env bằng key giả, chỉ trong lúc chạy test này.
    # Test không phụ thuộc .env của từng máy (máy CI không có .env).
    monkeypatch.setattr(settings, "momo_partner_code", "TESTSHOP")
    monkeypatch.setattr(settings, "momo_access_key", "test-access")
    monkeypatch.setattr(settings, "momo_secret_key", "test-secret")


def test_create_payment_returns_pay_url_and_signs(monkeypatch, fake_keys):
    sent = {}
    # Cái hộp để "bắt" body mà code gửi đi, sau đó soi lại.

    def fake_post(url, json, timeout):
        sent["body"] = json
        return FakeResponse(
            {"resultCode": 0, "message": "OK", "payUrl": "https://fake/pay"}
        )
        # Giả làm MoMo trả lời "thành công".

    monkeypatch.setattr(momo.httpx, "post", fake_post)
    # Từ giờ tới hết test, httpx.post = fake_post. Không có gói tin nào ra mạng.
    url = momo.create_payment(
        "SHOP1-1", 312500, "Don 1", "http://web/orders/1", "http://api/ipn"
    )
    assert url == "https://fake/pay"
    # Hàm trả đúng payUrl lấy từ câu trả lời của MoMo."

    b = sent["body"]
    raw = (
        f"accessKey=test-access&amount=312500&extraData=&ipnUrl=http://api/ipn"
        f"&orderId=SHOP1-1&orderInfo=Don 1&partnerCode=TESTSHOP"
        f"&redirectUrl=http://web/orders/1&requestId={b['requestId']}&requestType=payWithMethod"
    )
    # Tự ghép lại chuỗi ký ĐÚNG thứ tự MoMo (gõ tay, độc lập với code).
    assert b["signature"] == momo.sign(raw, "test-secret")
    # Chữ ký code gửi đi phải khớp. Lệch = code ghép sai thứ tự hoặc sai giá trị.
    assert b["amount"] == 312500


def test_create_payment_momo_refuses(monkeypatch, fake_keys):
    monkeypatch.setattr(
        momo.httpx,
        "post",
        lambda *a, **k: FakeResponse({"resultCode": 11, "message": "bad"}),
    )
    # Giả làm MoMo trả lời "từ chối" (resultCode khác 0).
    with pytest.raises(BadGateway):
        momo.create_payment("SHOP1-1", 312500, "Don 1", "http://web", "http://api/ipn")
    # Mong đợi: ném BadGateway (sẽ thành HTTP 502)


def test_create_payment_timeout(monkeypatch, fake_keys):
    def boom(*a, **k):
        raise httpx.ReadTimeout("too slow")
        # Giả làm MoMo im lặng quá 10 giây.

    monkeypatch.setattr(momo.httpx, "post", boom)
    with pytest.raises(BadGateway):
        momo.create_payment("SHOP1-1", 312500, "Don 1", "http://web", "http://api/ipn")
    # Mong đợi: ném BadGateway (sẽ thành HTTP 502).
