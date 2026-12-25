# =====================================================================================
# SHOP-030: test API đặt hàng (POST /orders, GET /orders/mine, GET /orders/{id}).
# Dữ liệu mẫu (seed.py, nạp lại trước MỖI test bởi conftest.py):
#   id 1 Blue T-shirt 12.50 kho 10 | id 2 Coffee mug 7.00 kho 0 | id 3 Notebook 3.25 kho 42
# =====================================================================================
import pytest

from tests.conftest import client, login_headers


def stock_of(product_id: int) -> int:
    # Đọc kho hiện tại qua API công khai (không cần token).
    return client.get(f"/products/{product_id}").json()["stock"]


def cash_order(items, headers):
    # Gửi 1 đơn tiền mặt. items = [(id món, số lượng), ...]
    return client.post(
        "/orders",
        json={
            "items": [{"product_id": p, "quantity": q} for p, q in items],
            "payment_method": "cash",
        },
        headers=headers,
    )


def test_order_needs_login():
    r = client.post(
        "/orders",
        json={"items": [{"product_id": 1, "quantity": 1}], "payment_method": "cash"},
    )
    assert r.status_code == 401
    # Không có token → 401, và kho không đổi.
    assert stock_of(1) == 10


def test_cash_order_success(customer_headers):
    r = cash_order([(1, 2), (3, 4)], customer_headers)
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "PENDING"
    assert body["payment_method"] == "cash"
    assert body["pay_url"] is None
    assert body["subtotal"] == "38.00"  # 12.50×2 + 3.25×4
    assert body["shipping_fee"] == "3.00"  # QA-practice: tạm tính < 50.00 → ship 3.00
    assert body["total"] == "41.00"
    # Toán: 12.50 × 2 = 25.00 ; 3.25 × 4 = 13.00 ; 25.00 + 13.00 = 38.00
    assert [(i["name"], i["quantity"]) for i in body["items"]] == [
        ("Blue T-shirt", 2),
        ("Notebook", 4),
    ]
    assert stock_of(1) == 8  # 10 - 2
    assert stock_of(3) == 38  # 42 - 4


def test_price_from_client_is_ignored(customer_headers):
    r = client.post(
        "/orders",
        json={
            "items": [{"product_id": 1, "quantity": 1, "price": "0.01"}],
            "payment_method": "cash",
            "total": "0.01",
        },
        headers=customer_headers,
    )
    # Khách gian sửa giá trong F12. Server BỎ QUA các ô lạ, tự lấy giá trong database.
    assert r.status_code == 201
    assert r.json()["subtotal"] == "12.50"
    assert r.json()["total"] == "15.50"  # 12.50 + ship 3.00 (QA-practice)


def test_duplicate_lines_are_merged(customer_headers):
    r = cash_order([(1, 6), (1, 5)], customer_headers)
    # Cùng món 2 dòng: 6 + 5 = 11 > kho 10 → phải bị chặn, dù từng dòng riêng đều ≤ 10.
    assert r.status_code == 409
    assert stock_of(1) == 10


def test_out_of_stock_rolls_back_everything(customer_headers):
    r = cash_order([(1, 2), (2, 1)], customer_headers)
    # Món 1 đủ hàng, món 2 (kho 0) không đủ → CẢ đơn bị từ chối.
    assert r.status_code == 409
    assert "Coffee mug" in r.json()["detail"]
    assert stock_of(1) == 10
    # Kho món 1 KHÔNG bị trừ: mọi thứ chưa commit đã bị bỏ (rollback).
    assert client.get("/orders/mine", headers=customer_headers).json() == []


def test_unknown_product_404(customer_headers):
    assert cash_order([(999, 1)], customer_headers).status_code == 404


@pytest.mark.parametrize("qty", [0, -1, 100])
def test_quantity_out_of_range_422(customer_headers, qty):
    # Giá trị biên: hợp lệ là 1..99. 0, -1, 100 → 422.
    assert cash_order([(1, qty)], customer_headers).status_code == 422


def test_empty_cart_422(customer_headers):
    r = client.post(
        "/orders", json={"items": [], "payment_method": "cash"}, headers=customer_headers
    )
    assert r.status_code == 422


def test_unknown_payment_method_422(customer_headers):
    r = client.post(
        "/orders",
        json={"items": [{"product_id": 1, "quantity": 1}], "payment_method": "visa"},
        headers=customer_headers,
    )
    assert r.status_code == 422


def test_momo_not_implemented_yet(customer_headers):
    # Test "giữ chỗ": khi làm ticket MoMo, bạn SỬA test này thành test MoMo thật.
    r = client.post(
        "/orders",
        json={"items": [{"product_id": 1, "quantity": 1}], "payment_method": "momo"},
        headers=customer_headers,
    )
    assert r.status_code == 501
    assert stock_of(1) == 10


def test_my_orders_newest_first(customer_headers):
    first = cash_order([(1, 1)], customer_headers).json()["id"]
    second = cash_order([(3, 1)], customer_headers).json()["id"]
    ids = [o["id"] for o in client.get("/orders/mine", headers=customer_headers).json()]
    assert ids == [second, first]


def test_cannot_see_other_users_order(customer_headers):
    order_id = cash_order([(1, 1)], customer_headers).json()["id"]
    assert (
        client.get(f"/orders/{order_id}", headers=customer_headers).status_code == 200
    )

    client.post(
        "/auth/register", json={"email": "other@example.com", "password": "other-pass-1"}
    )
    other = login_headers("other@example.com", "other-pass-1")
    assert client.get(f"/orders/{order_id}", headers=other).status_code == 404
    # Người khác đoán id đơn → 404 (chống IDOR).
    assert client.get("/orders/mine", headers=other).json() == []
