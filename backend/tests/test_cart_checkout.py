from fastapi.testclient import TestClient


def create_product(client: TestClient, **overrides) -> dict:
    payload = {
        "name": "Yoga Mat",
        "sku": "YM-100",
        "description": "Non-slip mat",
        "category": "Sports",
        "price": "20.00",
        "stock": 10,
    }
    payload.update(overrides)
    response = client.post("/products", json=payload)
    assert response.status_code == 201
    return response.json()


def test_get_cart_auto_creates_empty_cart(client: TestClient) -> None:
    response = client.get("/cart/cart-abc")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == "cart-abc"
    assert body["items"] == []
    assert body["total"] == "0"


def test_add_item_to_cart(client: TestClient) -> None:
    product = create_product(client)
    response = client.post(
        "/cart/cart-1/items", json={"product_id": product["id"], "quantity": 2}
    )
    assert response.status_code == 201
    body = response.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 2
    assert body["items"][0]["line_total"] == "40.00"
    assert body["total"] == "40.00"


def test_adding_same_product_twice_increments_quantity(client: TestClient) -> None:
    product = create_product(client)
    client.post("/cart/cart-2/items", json={"product_id": product["id"], "quantity": 1})
    response = client.post(
        "/cart/cart-2/items", json={"product_id": product["id"], "quantity": 1}
    )
    body = response.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 2


def test_add_item_exceeding_stock_returns_409(client: TestClient) -> None:
    product = create_product(client, stock=3)
    response = client.post(
        "/cart/cart-3/items", json={"product_id": product["id"], "quantity": 5}
    )
    assert response.status_code == 409


def test_update_item_quantity(client: TestClient) -> None:
    product = create_product(client)
    added = client.post(
        "/cart/cart-4/items", json={"product_id": product["id"], "quantity": 1}
    ).json()
    item_id = added["items"][0]["id"]
    response = client.patch(f"/cart/cart-4/items/{item_id}", json={"quantity": 5})
    assert response.status_code == 200
    assert response.json()["items"][0]["quantity"] == 5


def test_update_item_quantity_exceeding_stock_returns_409(client: TestClient) -> None:
    product = create_product(client, stock=3)
    added = client.post(
        "/cart/cart-5/items", json={"product_id": product["id"], "quantity": 1}
    ).json()
    item_id = added["items"][0]["id"]
    response = client.patch(f"/cart/cart-5/items/{item_id}", json={"quantity": 10})
    assert response.status_code == 409


def test_remove_item_from_cart(client: TestClient) -> None:
    product = create_product(client)
    added = client.post(
        "/cart/cart-6/items", json={"product_id": product["id"], "quantity": 1}
    ).json()
    item_id = added["items"][0]["id"]
    response = client.delete(f"/cart/cart-6/items/{item_id}")
    assert response.status_code == 200
    assert response.json()["items"] == []


def test_cart_item_not_found_for_wrong_cart(client: TestClient) -> None:
    product = create_product(client)
    added = client.post(
        "/cart/cart-7/items", json={"product_id": product["id"], "quantity": 1}
    ).json()
    item_id = added["items"][0]["id"]
    response = client.delete(f"/cart/other-cart/items/{item_id}")
    assert response.status_code == 404


def test_checkout_creates_order_and_decrements_stock(client: TestClient) -> None:
    product = create_product(client, stock=10)
    client.post("/cart/cart-8/items", json={"product_id": product["id"], "quantity": 3})

    response = client.post("/cart/cart-8/checkout")
    assert response.status_code == 201
    order = response.json()
    assert order["status"] == "paid"
    assert order["payment_reference"].startswith("FAKE-")
    assert order["total_amount"] == "60.00"
    assert len(order["items"]) == 1
    assert order["items"][0]["quantity"] == 3
    assert order["items"][0]["product_sku"] == product["sku"]

    remaining_product = client.get(f"/products/{product['id']}").json()
    assert remaining_product["stock"] == 7

    cart_after = client.get("/cart/cart-8").json()
    assert cart_after["items"] == []


def test_checkout_empty_cart_returns_400(client: TestClient) -> None:
    response = client.post("/cart/empty-cart/checkout")
    assert response.status_code == 400


def test_checkout_insufficient_stock_returns_409_and_leaves_cart_intact(
    client: TestClient,
) -> None:
    product = create_product(client, stock=2)
    client.post("/cart/cart-9/items", json={"product_id": product["id"], "quantity": 2})

    client.put(f"/products/{product['id']}", json={"stock": 1})

    response = client.post("/cart/cart-9/checkout")
    assert response.status_code == 409

    cart_after = client.get("/cart/cart-9").json()
    assert len(cart_after["items"]) == 1

    untouched_product = client.get(f"/products/{product['id']}").json()
    assert untouched_product["stock"] == 1


def test_order_snapshots_price_at_purchase_time(client: TestClient) -> None:
    product = create_product(client, price="50.00", stock=5)
    client.post("/cart/cart-10/items", json={"product_id": product["id"], "quantity": 1})
    order = client.post("/cart/cart-10/checkout").json()

    client.put(f"/products/{product['id']}", json={"price": "999.00"})

    refetched_order = client.get(f"/orders/{order['id']}").json()
    assert refetched_order["items"][0]["unit_price"] == "50.00"
    assert refetched_order["total_amount"] == "50.00"


def test_list_orders_filtered_by_cart_id(client: TestClient) -> None:
    product = create_product(client, stock=5)
    client.post("/cart/cart-11/items", json={"product_id": product["id"], "quantity": 1})
    client.post("/cart/cart-11/checkout")

    response = client.get("/orders", params={"cart_id": "cart-11"})
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["cart_id"] == "cart-11"


def test_get_order_not_found(client: TestClient) -> None:
    response = client.get("/orders/999")
    assert response.status_code == 404
