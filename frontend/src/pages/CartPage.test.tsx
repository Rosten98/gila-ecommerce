import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/renderWithProviders'
import { CartPage } from './CartPage'
import * as api from '../lib/api'
import type { Cart, Order } from '../lib/types'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('../lib/api')

beforeEach(() => {
  localStorage.setItem('gila-cart-id', 'test-cart-id')
  mockNavigate.mockReset()
  vi.mocked(api.removeCartItem).mockReset()
  vi.mocked(api.updateCartItem).mockReset()
  vi.mocked(api.checkout).mockReset()
})

describe('CartPage', () => {
  it('shows an empty-cart message with a link back to the catalog', async () => {
    const emptyCart: Cart = { id: 'test-cart-id', items: [], total: '0.00' }
    vi.mocked(api.getCart).mockResolvedValue(emptyCart)

    renderWithProviders(<CartPage />)

    expect(await screen.findByText('Your cart is empty.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse the catalog' })).toHaveAttribute('href', '/')
  })

  it('renders cart items and the total', async () => {
    const cart: Cart = {
      id: 'test-cart-id',
      items: [
        {
          id: 1,
          product_id: 10,
          product_name: 'Running Shoes',
          product_sku: 'RS-001',
          unit_price: '89.99',
          quantity: 2,
          line_total: '179.98',
        },
      ],
      total: '179.98',
    }
    vi.mocked(api.getCart).mockResolvedValue(cart)

    renderWithProviders(<CartPage />)

    expect(await screen.findByText('Running Shoes')).toBeInTheDocument()
    const amounts = screen.getAllByText('$179.98')
    expect(amounts).toHaveLength(2)
  })

  it('checks out and navigates to the order confirmation page', async () => {
    const cart: Cart = {
      id: 'test-cart-id',
      items: [
        {
          id: 1,
          product_id: 10,
          product_name: 'Running Shoes',
          product_sku: 'RS-001',
          unit_price: '89.99',
          quantity: 1,
          line_total: '89.99',
        },
      ],
      total: '89.99',
    }
    const order: Order = {
      id: 42,
      cart_id: 'test-cart-id',
      status: 'paid',
      payment_reference: 'FAKE-ABC123',
      total_amount: '89.99',
      created_at: '2026-01-01T00:00:00Z',
      items: [],
    }
    vi.mocked(api.getCart).mockResolvedValue(cart)
    vi.mocked(api.checkout).mockResolvedValue(order)

    renderWithProviders(<CartPage />)

    const checkoutButton = await screen.findByRole('button', { name: /Checkout/ })
    await userEvent.click(checkoutButton)

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/orders/42'))
    expect(api.checkout).toHaveBeenCalledWith('test-cart-id')
  })

  it('removes an item when its remove control is clicked', async () => {
    const cart: Cart = {
      id: 'test-cart-id',
      items: [
        {
          id: 1,
          product_id: 10,
          product_name: 'Running Shoes',
          product_sku: 'RS-001',
          unit_price: '89.99',
          quantity: 1,
          line_total: '89.99',
        },
      ],
      total: '89.99',
    }
    vi.mocked(api.getCart).mockResolvedValue(cart)
    vi.mocked(api.removeCartItem).mockResolvedValue({ id: 'test-cart-id', items: [], total: '0.00' })

    renderWithProviders(<CartPage />)

    const removeButton = await screen.findByRole('button', { name: 'Remove' })
    await userEvent.click(removeButton)

    await waitFor(() => expect(api.removeCartItem).toHaveBeenCalledWith('test-cart-id', 1))
  })
})
