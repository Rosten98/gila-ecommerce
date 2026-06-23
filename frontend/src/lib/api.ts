import type {
  Cart,
  CartItem,
  ImportReport,
  Order,
  Product,
  ProductInput,
  ProductSearchParams,
  ProductSearchResponse,
} from './types'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

interface PydanticValidationError {
  loc: (string | number)[]
  msg: string
}

async function extractErrorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => null)
  if (body && typeof body.detail === 'string') {
    return body.detail
  }
  if (body && Array.isArray(body.detail)) {
    return (body.detail as PydanticValidationError[])
      .map((err) => `${err.loc.slice(1).join('.')}: ${err.msg}`)
      .join('; ')
  }
  return response.statusText || 'Request failed'
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  })

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

export function listProducts(skip = 0, limit = 50): Promise<Product[]> {
  return apiFetch(`/products${buildQuery({ skip, limit })}`)
}

export function searchProducts(params: ProductSearchParams): Promise<ProductSearchResponse> {
  return apiFetch(`/products/search${buildQuery(params as Record<string, string | number | undefined>)}`)
}

export function listCategories(): Promise<string[]> {
  return apiFetch('/products/categories')
}

export function getProduct(id: number): Promise<Product> {
  return apiFetch(`/products/${id}`)
}

export function createProduct(payload: ProductInput): Promise<Product> {
  return apiFetch('/products', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateProduct(id: number, payload: Partial<ProductInput>): Promise<Product> {
  return apiFetch(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
}

export function deleteProduct(id: number): Promise<void> {
  return apiFetch(`/products/${id}`, { method: 'DELETE' })
}

export function importProducts(file: File): Promise<ImportReport> {
  const formData = new FormData()
  formData.append('file', file)
  return apiFetch('/products/import', { method: 'POST', body: formData })
}

export function getCart(cartId: string): Promise<Cart> {
  return apiFetch(`/cart/${cartId}`)
}

export function addCartItem(
  cartId: string,
  productId: number,
  quantity: number,
): Promise<Cart> {
  return apiFetch(`/cart/${cartId}/items`, {
    method: 'POST',
    body: JSON.stringify({ product_id: productId, quantity }),
  })
}

export function updateCartItem(
  cartId: string,
  itemId: number,
  quantity: number,
): Promise<Cart> {
  return apiFetch(`/cart/${cartId}/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })
}

export function removeCartItem(cartId: string, itemId: number): Promise<Cart> {
  return apiFetch(`/cart/${cartId}/items/${itemId}`, { method: 'DELETE' })
}

export function checkout(cartId: string): Promise<Order> {
  return apiFetch(`/cart/${cartId}/checkout`, { method: 'POST' })
}

export function listOrders(cartId: string): Promise<Order[]> {
  return apiFetch(`/orders${buildQuery({ cart_id: cartId })}`)
}

export function getOrder(id: number): Promise<Order> {
  return apiFetch(`/orders/${id}`)
}

export type { Cart, CartItem, ImportReport, Order, Product, ProductInput }
