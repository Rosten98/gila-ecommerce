from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def non_blank(value: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError("must not be blank")
    return stripped


class ProductBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    sku: str = Field(min_length=1, max_length=64)
    description: str = Field(default="", max_length=2000)
    category: str = Field(default="Uncategorized", max_length=100)
    price: Decimal = Field(ge=0)
    stock: int = Field(ge=0)
    weight_kg: Decimal | None = Field(default=None, ge=0)

    @field_validator("name", "sku")
    @classmethod
    def validate_not_blank(cls, value: str) -> str:
        return non_blank(value)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    sku: str | None = Field(default=None, min_length=1, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=100)
    price: Decimal | None = Field(default=None, ge=0)
    stock: int | None = Field(default=None, ge=0)
    weight_kg: Decimal | None = Field(default=None, ge=0)

    @field_validator("name", "sku")
    @classmethod
    def validate_not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return value
        return non_blank(value)


class ProductRead(ProductBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class ImportRowError(BaseModel):
    row: int
    reason: str


class ImportReport(BaseModel):
    imported: int
    updated: int
    skipped: int
    errors: list[ImportRowError]


class ProductSearchResponse(BaseModel):
    items: list[ProductRead]
    total: int
    skip: int
    limit: int


class CartItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(default=1, ge=1)


class CartItemUpdate(BaseModel):
    quantity: int = Field(ge=1)


class CartItemRead(BaseModel):
    id: int
    product_id: int
    product_name: str
    product_sku: str
    unit_price: Decimal
    quantity: int
    line_total: Decimal


class CartRead(BaseModel):
    id: str
    items: list[CartItemRead]
    total: Decimal


class OrderItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int | None
    product_name: str
    product_sku: str
    unit_price: Decimal
    quantity: int
    line_total: Decimal


class OrderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    cart_id: str
    status: str
    payment_reference: str
    total_amount: Decimal
    created_at: datetime
    items: list[OrderItemRead]
