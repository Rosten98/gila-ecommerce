import { Link } from 'react-router-dom'
import { useState } from 'react'
import type { Product } from '../lib/types'
import { PriceTag } from './PriceTag'
import { StockBadge } from './StockBadge'

interface ProductCardProps {
  product: Product
  onAddToCart: (quantity: number) => void
  onDelete: () => void
  isAddingToCart: boolean
}

export function ProductCard({
  product,
  onAddToCart,
  onDelete,
  isAddingToCart,
}: ProductCardProps) {
  const [quantityInput, setQuantityInput] = useState('1')

  function resolvedQuantity(): number {
    const parsed = Number(quantityInput)
    if (!Number.isFinite(parsed) || parsed < 1) return 1
    return Math.min(Math.floor(parsed), Math.max(product.stock, 1))
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium text-muted">
            {product.category}
          </span>
          <h3 className="mt-1 font-display text-base font-semibold leading-snug text-ink">
            {product.name}
          </h3>
        </div>
        <StockBadge stock={product.stock} />
      </div>

      <p className="line-clamp-2 flex-1 text-sm text-muted">{product.description}</p>

      <PriceTag sku={product.sku} price={product.price} />

      <div className="flex items-center gap-2 pt-1">
        <input
          type="number"
          min={1}
          max={Math.max(product.stock, 1)}
          value={quantityInput}
          disabled={product.stock === 0}
          onChange={(e) => setQuantityInput(e.target.value)}
          className="w-16 rounded border border-line bg-paper px-2 py-1.5 text-sm disabled:opacity-50"
        />
        <button
          onClick={() => onAddToCart(resolvedQuantity())}
          disabled={product.stock === 0 || isAddingToCart}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {product.stock === 0 ? 'Sold out' : 'Add to cart'}
        </button>
      </div>

      <div className="flex items-center gap-3 border-t border-line pt-2 text-xs">
        <Link to={`/products/${product.id}/edit`} className="font-medium text-ink hover:underline">
          Edit
        </Link>
        <button onClick={onDelete} className="font-medium text-danger hover:underline">
          Delete
        </button>
      </div>
    </div>
  )
}
