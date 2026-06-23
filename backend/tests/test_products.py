from fastapi.testclient import TestClient


def test_create_product(client: TestClient, sample_product_payload: dict) -> None:
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 201
    body = response.json()
    assert body["sku"] == "RS-001"
    assert body["price"] == "89.99"
    assert "id" in body


def test_create_product_duplicate_sku_returns_409(
    client: TestClient, sample_product_payload: dict
) -> None:
    client.post("/products", json=sample_product_payload)
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 409


def test_create_product_rejects_negative_price(
    client: TestClient, sample_product_payload: dict
) -> None:
    sample_product_payload["price"] = "-10.00"
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 422


def test_create_product_rejects_negative_stock(
    client: TestClient, sample_product_payload: dict
) -> None:
    sample_product_payload["stock"] = -5
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 422


def test_create_product_rejects_blank_name(
    client: TestClient, sample_product_payload: dict
) -> None:
    sample_product_payload["name"] = "   "
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 422


def test_list_products(client: TestClient, sample_product_payload: dict) -> None:
    client.post("/products", json=sample_product_payload)
    response = client.get("/products")
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_get_product(client: TestClient, sample_product_payload: dict) -> None:
    created = client.post("/products", json=sample_product_payload).json()
    response = client.get(f"/products/{created['id']}")
    assert response.status_code == 200
    assert response.json()["name"] == "Running Shoes"


def test_get_product_not_found(client: TestClient) -> None:
    response = client.get("/products/999")
    assert response.status_code == 404


def test_update_product(client: TestClient, sample_product_payload: dict) -> None:
    created = client.post("/products", json=sample_product_payload).json()
    response = client.put(f"/products/{created['id']}", json={"price": "99.99", "stock": 200})
    assert response.status_code == 200
    body = response.json()
    assert body["price"] == "99.99"
    assert body["stock"] == 200
    assert body["name"] == "Running Shoes"


def test_delete_product(client: TestClient, sample_product_payload: dict) -> None:
    created = client.post("/products", json=sample_product_payload).json()
    response = client.delete(f"/products/{created['id']}")
    assert response.status_code == 204
    assert client.get(f"/products/{created['id']}").status_code == 404


def test_xss_payload_stored_as_literal_string(
    client: TestClient, sample_product_payload: dict
) -> None:
    sample_product_payload["sku"] = "XS-001"
    sample_product_payload["name"] = "<script>alert('xss')</script>"
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 201
    assert response.json()["name"] == "<script>alert('xss')</script>"


def test_sql_injection_payload_stored_as_literal_string(
    client: TestClient, sample_product_payload: dict
) -> None:
    sample_product_payload["sku"] = "SQL-001"
    sample_product_payload["name"] = "Robert'); DROP TABLE products;--"
    response = client.post("/products", json=sample_product_payload)
    assert response.status_code == 201

    listing = client.get("/products")
    assert listing.status_code == 200
    assert len(listing.json()) == 1
