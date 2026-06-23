const CART_ID_KEY = 'gila-cart-id'

export function getCartId(): string {
  let id = localStorage.getItem(CART_ID_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(CART_ID_KEY, id)
  }
  return id
}

export function formatMoney(value: string | number): string {
  const amount = typeof value === 'string' ? parseFloat(value) : value
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
