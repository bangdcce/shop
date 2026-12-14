from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_allowed_origin_gets_header():
    r = client.get("/products", headers={"Origin": "http://localhost:5173"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_other_origin_gets_no_header():
    r = client.get("/products", headers={"Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in r.headers


def test_preflight_allows_authorization_header():
    # the browser asks first (OPTIONS) before a POST with a token (SHOP-014, 015)
    r = client.options(
        "/products",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert r.status_code == 200
    assert "authorization" in r.headers["access-control-allow-headers"].lower()
