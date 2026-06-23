from fastapi.testclient import TestClient

from tests.test_cart import create_product


def test_list_orders_filtered_by_cart_id(client: TestClient) -> None:
    product = create_product(client)
    client.post("/cart/cart-A/items", json={"product_id": product["id"], "quantity": 1})
    client.post("/cart/cart-A/checkout")

    product2 = create_product(client, sku="W-200")
    client.post("/cart/cart-B/items", json={"product_id": product2["id"], "quantity": 1})
    client.post("/cart/cart-B/checkout")

    response = client.get("/orders", params={"cart_id": "cart-A"})
    orders = response.json()
    assert len(orders) == 1
    assert orders[0]["cart_id"] == "cart-A"


def test_get_order_not_found(client: TestClient) -> None:
    response = client.get("/orders/999")
    assert response.status_code == 404
