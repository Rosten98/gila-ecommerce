import csv
from decimal import Decimal, InvalidOperation
from io import StringIO

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Product
from app.schemas import ImportReport, ImportRowError


def parse_price(raw: str | None) -> Decimal:
    cleaned = (raw or "").strip().lstrip("$").strip()
    try:
        value = Decimal(cleaned)
    except InvalidOperation:
        raise ValueError(f"invalid price: '{raw}'")
    if value < 0:
        raise ValueError("price must be non-negative")
    return value


def parse_stock(raw: str | None) -> int:
    cleaned = (raw or "").strip()
    try:
        value = int(cleaned)
    except ValueError:
        raise ValueError(f"invalid stock: '{raw}'")
    if value < 0:
        raise ValueError("stock must be non-negative")
    return value


def parse_weight_kg(raw: str | None) -> Decimal | None:
    cleaned = (raw or "").strip()
    if not cleaned:
        return None
    try:
        value = Decimal(cleaned)
    except InvalidOperation:
        raise ValueError(f"invalid weight_kg: '{raw}'")
    if value < 0:
        raise ValueError("weight_kg must be non-negative")
    return value


def is_blank_row(row: dict[str, str | None]) -> bool:
    return all(not (value or "").strip() for value in row.values())


def import_products_from_csv(file_content: str, db: Session) -> ImportReport:
    reader = csv.DictReader(StringIO(file_content))
    seen_skus: set[str] = set()
    imported = 0
    updated = 0
    skipped = 0
    errors: list[ImportRowError] = []

    for line_number, row in enumerate(reader, start=2):
        if is_blank_row(row):
            skipped += 1
            continue

        try:
            name = (row.get("name") or "").strip()
            sku = (row.get("sku") or "").strip()
            if not name:
                raise ValueError("name is required")
            if not sku:
                raise ValueError("sku is required")
            if sku in seen_skus:
                raise ValueError(f"duplicate SKU within file: '{sku}'")

            price = parse_price(row.get("price"))
            stock = parse_stock(row.get("stock"))
            weight_kg = parse_weight_kg(row.get("weight_kg"))
            category = (row.get("category") or "").strip() or "Uncategorized"
            description = (row.get("description") or "").strip()
        except ValueError as exc:
            errors.append(ImportRowError(row=line_number, reason=str(exc)))
            continue

        seen_skus.add(sku)
        existing = db.scalar(select(Product).where(Product.sku == sku))
        if existing is not None:
            existing.name = name
            existing.description = description
            existing.category = category
            existing.price = price
            existing.stock = stock
            existing.weight_kg = weight_kg
            updated += 1
        else:
            db.add(
                Product(
                    name=name,
                    sku=sku,
                    description=description,
                    category=category,
                    price=price,
                    stock=stock,
                    weight_kg=weight_kg,
                )
            )
            imported += 1

    db.commit()
    return ImportReport(imported=imported, updated=updated, skipped=skipped, errors=errors)
