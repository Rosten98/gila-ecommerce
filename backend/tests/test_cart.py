from fastapi.testclient import TestClient


def create_product(client: TestClient, **overrides) -> dict:
    payload = {
        "name": "Widget",
        "sku": "W-100",
        "description": "A widget",
        "category": "Tools",
        "price": "10.00",
        "stock": 5,
    }
    payload.update(overrides)
    response = client.post("/products", json=payload)
    assert response.status_code == 201
    return response.json()


def test_get_cart_auto_creates_empty_cart(client: TestClient) -> None:
    response = client.get("/cart/cart-1")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == "cart-1"
    assert body["items"] == []
    assert float(body["total"]) == 0


def test_add_item_to_cart(client: TestClient) -> None:
    product = create_product(client)
    response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 2}
    )
    assert response.status_code == 201
    body = response.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 2
    assert body["total"] == "20.00"


def test_add_item_increments_existing_line(client: TestClient) -> None:
    product = create_product(client, stock=10)
    client.post("/cart/cart-1/items", json={"product_id": product["id"], "quantity": 2})
    response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 3}
    )
    body = response.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 5


def test_add_item_rejects_exceeding_stock(client: TestClient) -> None:
    product = create_product(client, stock=5)
    response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 6}
    )
    assert response.status_code == 409


def test_add_item_rejects_exceeding_stock_on_increment(client: TestClient) -> None:
    product = create_product(client, stock=5)
    client.post("/cart/cart-1/items", json={"product_id": product["id"], "quantity": 5})
    response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 1}
    )
    assert response.status_code == 409
    cart = client.get("/cart/cart-1").json()
    assert cart["items"][0]["quantity"] == 5


def test_add_item_404_for_missing_product(client: TestClient) -> None:
    response = client.post("/cart/cart-1/items", json={"product_id": 999, "quantity": 1})
    assert response.status_code == 404


def test_update_cart_item_quantity(client: TestClient) -> None:
    product = create_product(client, stock=10)
    add_response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 2}
    )
    item_id = add_response.json()["items"][0]["id"]
    response = client.patch(f"/cart/cart-1/items/{item_id}", json={"quantity": 7})
    assert response.status_code == 200
    assert response.json()["items"][0]["quantity"] == 7


def test_update_cart_item_rejects_exceeding_stock(client: TestClient) -> None:
    product = create_product(client, stock=5)
    add_response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 2}
    )
    item_id = add_response.json()["items"][0]["id"]
    response = client.patch(f"/cart/cart-1/items/{item_id}", json={"quantity": 6})
    assert response.status_code == 409
    cart = client.get("/cart/cart-1").json()
    assert cart["items"][0]["quantity"] == 2


def test_remove_cart_item(client: TestClient) -> None:
    product = create_product(client)
    add_response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 1}
    )
    item_id = add_response.json()["items"][0]["id"]
    response = client.delete(f"/cart/cart-1/items/{item_id}")
    assert response.status_code == 200
    assert response.json()["items"] == []


def test_cart_item_isolated_per_cart_id(client: TestClient) -> None:
    product = create_product(client)
    add_response = client.post(
        "/cart/cart-A/items", json={"product_id": product["id"], "quantity": 1}
    )
    item_id = add_response.json()["items"][0]["id"]
    response = client.patch(f"/cart/cart-B/items/{item_id}", json={"quantity": 2})
    assert response.status_code == 404


def test_checkout_creates_order_clears_cart_and_decrements_stock(client: TestClient) -> None:
    p1 = create_product(client, sku="P-1", price="5.00", stock=10)
    p2 = create_product(client, sku="P-2", price="20.00", stock=3)
    client.post("/cart/cart-1/items", json={"product_id": p1["id"], "quantity": 2})
    client.post("/cart/cart-1/items", json={"product_id": p2["id"], "quantity": 1})

    response = client.post("/cart/cart-1/checkout")
    assert response.status_code == 201
    order = response.json()
    assert order["status"] == "paid"
    assert order["payment_reference"].startswith("FAKE-")
    assert order["total_amount"] == "30.00"
    assert len(order["items"]) == 2

    cart = client.get("/cart/cart-1").json()
    assert cart["items"] == []

    assert client.get(f"/products/{p1['id']}").json()["stock"] == 8
    assert client.get(f"/products/{p2['id']}").json()["stock"] == 2


def test_checkout_empty_cart_returns_400(client: TestClient) -> None:
    response = client.post("/cart/empty-cart/checkout")
    assert response.status_code == 400


def test_checkout_is_atomic_on_insufficient_stock(client: TestClient) -> None:
    p1 = create_product(client, sku="P-1", price="5.00", stock=5)
    p2 = create_product(client, sku="P-2", price="20.00", stock=4)
    client.post("/cart/cart-1/items", json={"product_id": p1["id"], "quantity": 3})
    client.post("/cart/cart-1/items", json={"product_id": p2["id"], "quantity": 2})

    client.put(f"/products/{p2['id']}", json={"stock": 1})

    response = client.post("/cart/cart-1/checkout")
    assert response.status_code == 409

    assert client.get(f"/products/{p1['id']}").json()["stock"] == 5
    assert client.get(f"/products/{p2['id']}").json()["stock"] == 1

    cart = client.get("/cart/cart-1").json()
    assert len(cart["items"]) == 2


def test_checkout_snapshots_price_independent_of_later_changes(client: TestClient) -> None:
    product = create_product(client, sku="P-1", price="10.00", stock=5)
    client.post("/cart/cart-1/items", json={"product_id": product["id"], "quantity": 1})
    order = client.post("/cart/cart-1/checkout").json()

    client.put(f"/products/{product['id']}", json={"price": "15.00"})

    refetched = client.get(f"/orders/{order['id']}").json()
    assert refetched["items"][0]["unit_price"] == "10.00"


def test_delete_product_blocked_while_in_active_cart(client: TestClient) -> None:
    product = create_product(client)
    client.post("/cart/cart-1/items", json={"product_id": product["id"], "quantity": 1})
    response = client.delete(f"/products/{product['id']}")
    assert response.status_code == 409


def test_delete_product_allowed_after_checkout_order_keeps_snapshot(
    client: TestClient,
) -> None:
    product = create_product(client)
    client.post("/cart/cart-1/items", json={"product_id": product["id"], "quantity": 1})
    order = client.post("/cart/cart-1/checkout").json()

    response = client.delete(f"/products/{product['id']}")
    assert response.status_code == 204

    refetched = client.get(f"/orders/{order['id']}").json()
    assert refetched["items"][0]["product_id"] is None
    assert refetched["items"][0]["product_name"] == "Widget"
