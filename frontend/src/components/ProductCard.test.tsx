import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ProductCard } from './ProductCard'
import type { Product } from '../lib/types'

const product: Product = {
  id: 1,
  name: 'Running Shoes',
  sku: 'RS-001',
  description: 'Lightweight running shoes for daily training',
  category: 'Footwear',
  price: '89.99',
  stock: 5,
  weight_kg: '0.35',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

function renderCard(overrides: Partial<Product> = {}) {
  const onAddToCart = vi.fn()
  const onDelete = vi.fn()
  render(
    <MemoryRouter>
      <ProductCard
        product={{ ...product, ...overrides }}
        onAddToCart={onAddToCart}
        onDelete={onDelete}
        isAddingToCart={false}
      />
    </MemoryRouter>,
  )
  return { onAddToCart, onDelete }
}

describe('ProductCard', () => {
  it('adds to cart with the default quantity of 1', async () => {
    const { onAddToCart } = renderCard()
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(onAddToCart).toHaveBeenCalledWith(1)
  })

  it('adds to cart with a quantity the user enters', async () => {
    const { onAddToCart } = renderCard()
    const quantityInput = screen.getByRole('spinbutton')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '3')
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(onAddToCart).toHaveBeenCalledWith(3)
  })

  it('allows fully clearing the quantity field before typing a new value', async () => {
    const { onAddToCart } = renderCard({ stock: 50 })
    const quantityInput = screen.getByRole('spinbutton')
    await userEvent.clear(quantityInput)
    expect(quantityInput).toHaveValue(null)
    await userEvent.type(quantityInput, '12')
    expect(quantityInput).toHaveValue(12)
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(onAddToCart).toHaveBeenCalledWith(12)
  })

  it('clamps a requested quantity down to available stock', async () => {
    const { onAddToCart } = renderCard({ stock: 4 })
    const quantityInput = screen.getByRole('spinbutton')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '99')
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(onAddToCart).toHaveBeenCalledWith(4)
  })

  it('defaults to a quantity of 1 if the field is left empty', async () => {
    const { onAddToCart } = renderCard()
    const quantityInput = screen.getByRole('spinbutton')
    await userEvent.clear(quantityInput)
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(onAddToCart).toHaveBeenCalledWith(1)
  })

  it('disables add-to-cart and shows "Sold out" when stock is zero', () => {
    renderCard({ stock: 0 })
    const button = screen.getByRole('button', { name: 'Sold out' })
    expect(button).toBeDisabled()
  })

  it('calls onDelete when the delete control is clicked', async () => {
    const { onDelete } = renderCard()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('links to the edit page for this product', () => {
    renderCard()
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/products/1/edit',
    )
  })
})
