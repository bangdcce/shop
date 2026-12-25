# Test cho các tính năng QA-practice (24/12). Luật đầy đủ: docs/qa-practice-spec.md.
# Dữ liệu seed: 1 Blue T-shirt 12.50 (kho 10) · 2 Coffee mug 7.00 (kho 0) · 3 Notebook 3.25 (kho 42).
import pytest

from tests.conftest import client
from tests.test_orders import stock_of


def names(r):
    return [p["name"] for p in r.json()]


# ---- Mục 1: tìm kiếm + sắp xếp sản phẩm ----
def test_search_is_case_insensitive_and_trimmed():
    assert names(client.get("/products", params={"q": "  MUG "})) == ["Coffee mug"]


def test_blank_search_returns_everything():
    assert len(client.get("/products", params={"q": "   "}).json()) == 3


def test_percent_sign_is_literal():
    assert client.get("/products", params={"q": "%"}).json() == []


def test_search_too_long_422():
    assert client.get("/products", params={"q": "a" * 51}).status_code == 422


@pytest.mark.parametrize(
    "sort, expected",
    [
        ("price_asc", ["Notebook", "Coffee mug", "Blue T-shirt"]),
        ("price_desc", ["Blue T-shirt", "Coffee mug", "Notebook"]),
        ("name_asc", ["Blue T-shirt", "Coffee mug", "Notebook"]),
    ],
)
def test_sort(sort, expected):
    assert names(client.get("/products", params={"sort": sort})) == expected


def test_unknown_sort_422():
    assert client.get("/products", params={"sort": "newest"}).status_code == 422


# ---- Mục 2: luật mật khẩu ----
@pytest.mark.parametrize(
    "password, status",
    [
        ("abcdefg1", 201),
        ("a1" * 32, 201),  # 64 ký tự: đúng trần
        ("a1" * 32 + "x", 422),  # 65 ký tự
        ("abcdefgh", 422),  # không có số
        ("12345678", 422),  # không có chữ
        ("abcd efg1", 422),  # có khoảng trắng
    ],
)
def test_password_rules(password, status):
    r = client.post("/auth/register", json={"email": "pw@example.com", "password": password})
    assert r.status_code == status


# ---- Mục 3: coupon + phí ship (POST /orders/quote) ----
def quote(items, code=None):
    return client.post(
        "/orders/quote",
        json={"items": [{"product_id": p, "quantity": q} for p, q in items], "coupon_code": code},
    )


@pytest.mark.parametrize(
    "items, code, expected",
    [
        ([(3, 1)], None, ("3.25", "0.00", "3.00", "6.25")),
        ([(1, 4)], None, ("50.00", "0.00", "0.00", "50.00")),  # đúng mốc 50.00 → free ship
        ([(1, 2)], "save10", ("25.00", "2.50", "3.00", "25.50")),  # chữ thường vẫn nhận
        ([(1, 8)], "SAVE10", ("100.00", "10.00", "0.00", "90.00")),  # trần giảm 10.00
        ([(1, 3)], "FLAT5", ("37.50", "5.00", "3.00", "35.50")),
        ([(3, 1)], "FREESHIP", ("3.25", "0.00", "0.00", "3.25")),
        ([(1, 1), (3, 3)], " SAVE10 ", ("22.25", "2.23", "3.00", "23.02")),  # 2.225 → 2.23
    ],
)
def test_quote(items, code, expected):
    r = quote(items, code)
    assert r.status_code == 200, r.text
    b = r.json()
    assert (b["subtotal"], b["discount"], b["shipping_fee"], b["total"]) == expected


@pytest.mark.parametrize(
    "items, code, detail",
    [
        ([(3, 6)], "SAVE10", "SAVE10 needs a subtotal of at least 20.00"),  # 19.50
        ([(1, 2)], "FLAT5", "FLAT5 needs a subtotal of at least 30.00"),  # 25.00
        ([(1, 1)], "EXPIRED24", "Coupon expired"),
        ([(1, 1)], "HELLO", "Invalid coupon"),
    ],
)
def test_quote_rejected(items, code, detail):
    r = quote(items, code)
    assert r.status_code == 400
    assert r.json()["detail"] == detail


def test_bad_coupon_does_not_create_order_or_touch_stock(customer_headers):
    r = client.post(
        "/orders",
        json={"items": [{"product_id": 1, "quantity": 1}], "payment_method": "cash", "coupon_code": "HELLO"},
        headers=customer_headers,
    )
    assert r.status_code == 400
    assert stock_of(1) == 10


# ---- Mục 4: trạng thái đơn ----
def new_order(headers):
    r = client.post(
        "/orders",
        json={"items": [{"product_id": 1, "quantity": 2}], "payment_method": "cash"},
        headers=headers,
    )
    return r.json()["id"]


def set_status(order_id, status, headers):
    return client.patch(f"/orders/{order_id}/status", json={"status": status}, headers=headers)


def test_happy_path(customer_headers, admin_headers):
    oid = new_order(customer_headers)
    for s in ["PAID", "SHIPPED", "DELIVERED"]:
        assert set_status(oid, s, admin_headers).json()["status"] == s


def test_skip_a_step_409(customer_headers, admin_headers):
    oid = new_order(customer_headers)
    r = set_status(oid, "DELIVERED", admin_headers)
    assert r.status_code == 409
    assert r.json()["detail"] == "Cannot change status from PENDING to DELIVERED"


def test_customer_cancel_restocks(customer_headers):
    oid = new_order(customer_headers)
    assert stock_of(1) == 8
    r = client.post(f"/orders/{oid}/cancel", headers=customer_headers)
    assert r.json()["status"] == "CANCELLED"
    assert stock_of(1) == 10
    assert client.post(f"/orders/{oid}/cancel", headers=customer_headers).status_code == 409


def test_customer_cannot_cancel_paid(customer_headers, admin_headers):
    oid = new_order(customer_headers)
    set_status(oid, "PAID", admin_headers)
    assert client.post(f"/orders/{oid}/cancel", headers=customer_headers).status_code == 409
    assert set_status(oid, "CANCELLED", admin_headers).status_code == 200


def test_shipped_cannot_be_cancelled(customer_headers, admin_headers):
    oid = new_order(customer_headers)
    set_status(oid, "PAID", admin_headers)
    set_status(oid, "SHIPPED", admin_headers)
    assert set_status(oid, "CANCELLED", admin_headers).status_code == 409


def test_status_needs_admin(customer_headers):
    oid = new_order(customer_headers)
    assert set_status(oid, "PAID", customer_headers).status_code == 403


def test_admin_lists_all_orders_with_filter(customer_headers, admin_headers):
    a = new_order(customer_headers)
    new_order(customer_headers)
    set_status(a, "PAID", admin_headers)
    r = client.get("/orders", params={"status": "PAID"}, headers=admin_headers)
    assert [o["id"] for o in r.json()] == [a]
    assert r.json()[0]["user_email"] == "cus@example.com"
    assert client.get("/orders", headers=customer_headers).status_code == 403
