from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Cart, CartItem, Order, OrderItem, Product
from app.schemas import CartItemCreate, CartItemRead, CartItemUpdate, CartRead, OrderRead

router = APIRouter(prefix="/cart", tags=["cart"])


def get_or_create_cart(db: Session, cart_id: str) -> Cart:
    cart = db.get(Cart, cart_id)
    if cart is None:
        cart = Cart(id=cart_id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart


def get_owned_item_or_404(db: Session, cart_id: str, item_id: int) -> CartItem:
    item = db.get(CartItem, item_id)
    if item is None or item.cart_id != cart_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found")
    return item


def build_cart_read(cart: Cart) -> CartRead:
    items: list[CartItemRead] = []
    total = Decimal("0")
    for item in cart.items:
        line_total = item.product.price * item.quantity
        total += line_total
        items.append(
            CartItemRead(
                id=item.id,
                product_id=item.product_id,
                product_name=item.product.name,
                product_sku=item.product.sku,
                unit_price=item.product.price,
                quantity=item.quantity,
                line_total=line_total,
            )
        )
    return CartRead(id=cart.id, items=items, total=total)


@router.get("/{cart_id}", response_model=CartRead)
def get_cart(cart_id: str, db: Session = Depends(get_db)) -> CartRead:
    cart = get_or_create_cart(db, cart_id)
    return build_cart_read(cart)


@router.post("/{cart_id}/items", response_model=CartRead, status_code=status.HTTP_201_CREATED)
def add_item(cart_id: str, payload: CartItemCreate, db: Session = Depends(get_db)) -> CartRead:
    cart = get_or_create_cart(db, cart_id)
    product = db.get(Product, payload.product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    existing = db.scalar(
        select(CartItem).where(
            CartItem.cart_id == cart_id, CartItem.product_id == payload.product_id
        )
    )
    desired_quantity = (existing.quantity if existing else 0) + payload.quantity
    if desired_quantity > product.stock:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {product.stock} of '{product.name}' in stock",
        )

    if existing:
        existing.quantity = desired_quantity
    else:
        db.add(CartItem(cart_id=cart_id, product_id=payload.product_id, quantity=payload.quantity))
    db.commit()
    db.refresh(cart)
    return build_cart_read(cart)


@router.patch("/{cart_id}/items/{item_id}", response_model=CartRead)
def update_item_quantity(
    cart_id: str,
    item_id: int,
    payload: CartItemUpdate,
    db: Session = Depends(get_db),
) -> CartRead:
    cart = get_or_create_cart(db, cart_id)
    item = get_owned_item_or_404(db, cart_id, item_id)
    if payload.quantity > item.product.stock:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {item.product.stock} of '{item.product.name}' in stock",
        )
    item.quantity = payload.quantity
    db.commit()
    db.refresh(cart)
    return build_cart_read(cart)


@router.delete("/{cart_id}/items/{item_id}", response_model=CartRead)
def remove_item(cart_id: str, item_id: int, db: Session = Depends(get_db)) -> CartRead:
    cart = get_or_create_cart(db, cart_id)
    item = get_owned_item_or_404(db, cart_id, item_id)
    db.delete(item)
    db.commit()
    db.refresh(cart)
    return build_cart_read(cart)


@router.post("/{cart_id}/checkout", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
def checkout(cart_id: str, db: Session = Depends(get_db)) -> Order:
    cart = get_or_create_cart(db, cart_id)
    if not cart.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty")

    for item in cart.items:
        if item.quantity > item.product.stock:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Only {item.product.stock} of '{item.product.name}' in stock",
            )

    order = Order(
        cart_id=cart_id,
        status="paid",
        payment_reference=f"FAKE-{uuid4().hex[:12].upper()}",
        total_amount=Decimal("0"),
    )

    total = Decimal("0")
    for item in cart.items:
        line_total = item.product.price * item.quantity
        total += line_total
        order.items.append(
            OrderItem(
                product_id=item.product_id,
                product_name=item.product.name,
                product_sku=item.product.sku,
                unit_price=item.product.price,
                quantity=item.quantity,
                line_total=line_total,
            )
        )
        item.product.stock -= item.quantity

    order.total_amount = total
    db.add(order)

    for item in list(cart.items):
        db.delete(item)

    db.commit()
    db.refresh(order)
    return order
