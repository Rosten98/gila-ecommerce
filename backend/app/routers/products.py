from decimal import Decimal

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product
from app.schemas import (
    ImportReport,
    ProductCreate,
    ProductRead,
    ProductSearchResponse,
    ProductUpdate,
)
from app.services.csv_import import import_products_from_csv

router = APIRouter(prefix="/products", tags=["products"])


def get_product_or_404(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)) -> Product:
    product = Product(**payload.model_dump())
    db.add(product)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Product with sku '{payload.sku}' already exists",
        )
    db.refresh(product)
    return product


@router.get("", response_model=list[ProductRead])
def list_products(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
) -> list[Product]:
    statement = select(Product).order_by(Product.id).offset(skip).limit(limit)
    return list(db.scalars(statement).all())


@router.post("/import", response_model=ImportReport)
async def import_products(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> ImportReport:
    raw_bytes = await file.read()
    content = raw_bytes.decode("utf-8-sig")
    return import_products_from_csv(content, db)


@router.get("/categories", response_model=list[str])
def list_categories(db: Session = Depends(get_db)) -> list[str]:
    rows = db.scalars(select(Product.category).distinct().order_by(Product.category)).all()
    return list(rows)


@router.get("/search", response_model=ProductSearchResponse)
def search_products(
    q: str | None = Query(default=None, min_length=1),
    category: str | None = Query(default=None),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ProductSearchResponse:
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="min_price cannot exceed max_price",
        )

    filters = []
    if q:
        pattern = f"%{q.strip()}%"
        filters.append(
            or_(
                Product.name.ilike(pattern),
                Product.sku.ilike(pattern),
                Product.description.ilike(pattern),
            )
        )
    if category:
        filters.append(func.lower(Product.category) == category.strip().lower())
    if min_price is not None:
        filters.append(Product.price >= min_price)
    if max_price is not None:
        filters.append(Product.price <= max_price)

    base_query = select(Product)
    count_query = select(func.count()).select_from(Product)
    for clause in filters:
        base_query = base_query.where(clause)
        count_query = count_query.where(clause)

    total = db.scalar(count_query) or 0
    items = list(db.scalars(base_query.order_by(Product.id).offset(skip).limit(limit)).all())

    return ProductSearchResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/{product_id}", response_model=ProductRead)
def get_product(product_id: int, db: Session = Depends(get_db)) -> Product:
    return get_product_or_404(db, product_id)


@router.put("/{product_id}", response_model=ProductRead)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
) -> Product:
    product = get_product_or_404(db, product_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(product, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Product with sku '{updates.get('sku')}' already exists",
        )
    db.refresh(product)
    return product


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db)) -> None:
    product = get_product_or_404(db, product_id)
    db.delete(product)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete product: it is currently in an active cart",
        )
