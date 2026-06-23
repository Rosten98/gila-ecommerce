export interface Product {
  id: number
  name: string
  sku: string
  description: string
  category: string
  price: string
  stock: number
  weight_kg: string | null
  created_at: string
  updated_at: string
}

export interface ProductInput {
  name: string
  sku: string
  description: string
  category: string
  price: string
  stock: number
  weight_kg: string | null
}

export interface ProductSearchResponse {
  items: Product[]
  total: number
  skip: number
  limit: number
}

export interface ProductSearchParams {
  q?: string
  category?: string
  min_price?: string
  max_price?: string
  skip?: number
  limit?: number
}

export interface CartItem {
  id: number
  product_id: number
  product_name: string
  product_sku: string
  unit_price: string
  quantity: number
  line_total: string
}

export interface Cart {
  id: string
  items: CartItem[]
  total: string
}

export interface OrderItem {
  id: number
  product_id: number | null
  product_name: string
  product_sku: string
  unit_price: string
  quantity: number
  line_total: string
}

export interface Order {
  id: number
  cart_id: string
  status: string
  payment_reference: string
  total_amount: string
  created_at: string
  items: OrderItem[]
}

export interface ImportRowError {
  row: number
  reason: string
}

export interface ImportReport {
  imported: number
  updated: number
  skipped: number
  errors: ImportRowError[]
}
