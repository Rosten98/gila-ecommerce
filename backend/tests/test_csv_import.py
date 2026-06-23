from pathlib import Path

from fastapi.testclient import TestClient

FIXTURES = Path(__file__).parent / "fixtures"


def upload_csv(client: TestClient, filename: str) -> dict:
    path = FIXTURES / filename
    with open(path, "rb") as f:
        response = client.post(
            "/products/import",
            files={"file": (filename, f, "text/csv")},
        )
    return response.json()


def test_import_real_sample_csv(client: TestClient) -> None:
    report = upload_csv(client, "sample_products.csv")

    assert report["imported"] == 88
    assert report["updated"] == 0
    assert report["skipped"] == 2
    assert len(report["errors"]) == 7

    error_rows = {e["row"] for e in report["errors"]}
    assert error_rows == {7, 16, 25, 36, 41, 56, 89}


def test_import_duplicate_sku_within_file_flagged_as_conflict(client: TestClient) -> None:
    report = upload_csv(client, "sample_products.csv")
    duplicate_sku_errors = [
        e for e in report["errors"] if "duplicate SKU" in e["reason"]
    ]
    assert len(duplicate_sku_errors) == 3
    assert {e["row"] for e in duplicate_sku_errors} == {36, 56, 89}


def test_import_invalid_price_and_negative_stock_rejected(client: TestClient) -> None:
    report = upload_csv(client, "sample_products.csv")
    reasons_by_row = {e["row"]: e["reason"] for e in report["errors"]}
    assert "price" in reasons_by_row[7]
    assert "stock" in reasons_by_row[16]


def test_import_blank_and_whitespace_name_rejected(client: TestClient) -> None:
    report = upload_csv(client, "sample_products.csv")
    reasons_by_row = {e["row"]: e["reason"] for e in report["errors"]}
    assert "name" in reasons_by_row[25]
    assert "name" in reasons_by_row[41]


def test_import_blank_category_defaults_to_uncategorized(client: TestClient) -> None:
    upload_csv(client, "sample_products.csv")
    response = client.get("/products", params={"limit": 100})
    products = response.json()
    gift_card = next(p for p in products if p["sku"] == "GC-025")
    assert gift_card["category"] == "Uncategorized"


def test_import_upserts_existing_sku_on_second_import(client: TestClient) -> None:
    csv_v1 = "name,sku,description,category,price,stock,weight_kg\nWidget,W-1,first,Tools,10.00,5,1.0\n"
    csv_v2 = "name,sku,description,category,price,stock,weight_kg\nWidget Updated,W-1,second,Tools,12.00,9,1.5\n"

    r1 = client.post(
        "/products/import",
        files={"file": ("v1.csv", csv_v1.encode(), "text/csv")},
    )
    assert r1.json()["imported"] == 1
    assert r1.json()["updated"] == 0

    r2 = client.post(
        "/products/import",
        files={"file": ("v2.csv", csv_v2.encode(), "text/csv")},
    )
    assert r2.json()["imported"] == 0
    assert r2.json()["updated"] == 1

    products = client.get("/products").json()
    assert len(products) == 1
    assert products[0]["name"] == "Widget Updated"
    assert products[0]["price"] == "12.00"
    assert products[0]["stock"] == 9


def test_import_skips_fully_blank_rows(client: TestClient) -> None:
    csv_with_blank = (
        "name,sku,description,category,price,stock,weight_kg\n"
        "Widget,W-2,desc,Tools,10.00,5,1.0\n"
        ",,,,,,\n"
    )
    response = client.post(
        "/products/import",
        files={"file": ("blank.csv", csv_with_blank.encode(), "text/csv")},
    )
    body = response.json()
    assert body["imported"] == 1
    assert body["skipped"] == 1
    assert body["errors"] == []
