from fastapi.testclient import TestClient


def seed_products(client: TestClient) -> None:
    products = [
        {
            "name": "Wireless Mouse",
            "sku": "WM-1",
            "description": "Ergonomic wireless mouse",
            "category": "Electronics",
            "price": "29.99",
            "stock": 50,
        },
        {
            "name": "Mouse Pad",
            "sku": "MP-1",
            "description": "Extended desk mat",
            "category": "Electronics",
            "price": "11.99",
            "stock": 100,
        },
        {
            "name": "Yoga Mat",
            "sku": "YM-1",
            "description": "Non-slip exercise mat",
            "category": "Sports",
            "price": "19.99",
            "stock": 200,
        },
        {
            "name": "Running Shoes",
            "sku": "RS-1",
            "description": "Daily trainer",
            "category": "Footwear",
            "price": "89.99",
            "stock": 30,
        },
    ]
    for payload in products:
        response = client.post("/products", json=payload)
        assert response.status_code == 201


def test_search_text_matches_name_substring(client: TestClient) -> None:
    seed_products(client)
    response = client.get("/products/search", params={"q": "mouse"})
    body = response.json()
    assert body["total"] == 2
    assert {p["sku"] for p in body["items"]} == {"WM-1", "MP-1"}


def test_search_category_filter_is_case_insensitive(client: TestClient) -> None:
    seed_products(client)
    response = client.get("/products/search", params={"category": "electronics"})
    body = response.json()
    assert body["total"] == 2
    assert {p["sku"] for p in body["items"]} == {"WM-1", "MP-1"}


def test_search_min_price_filter(client: TestClient) -> None:
    seed_products(client)
    response = client.get("/products/search", params={"min_price": "50"})
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["sku"] == "RS-1"


def test_search_price_range_filter(client: TestClient) -> None:
    seed_products(client)
    response = client.get(
        "/products/search", params={"min_price": "15", "max_price": "25"}
    )
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["sku"] == "YM-1"


def test_search_rejects_inverted_price_range(client: TestClient) -> None:
    seed_products(client)
    response = client.get(
        "/products/search", params={"min_price": "100", "max_price": "10"}
    )
    assert response.status_code == 422


def test_search_pagination_total_independent_of_limit(client: TestClient) -> None:
    seed_products(client)
    response = client.get(
        "/products/search", params={"category": "electronics", "limit": 1}
    )
    body = response.json()
    assert body["total"] == 2
    assert len(body["items"]) == 1


def test_search_with_no_filters_returns_everything(client: TestClient) -> None:
    seed_products(client)
    response = client.get("/products/search")
    assert response.json()["total"] == 4


def test_list_categories_returns_sorted_distinct_values(client: TestClient) -> None:
    seed_products(client)
    response = client.get("/products/categories")
    assert response.json() == ["Electronics", "Footwear", "Sports"]
