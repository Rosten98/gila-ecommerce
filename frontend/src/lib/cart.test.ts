import { beforeEach, describe, expect, it } from 'vitest'
import { formatMoney, getCartId } from './cart'

describe('getCartId', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('generates a UUID-shaped id on first call', () => {
    const id = getCartId()
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('persists the same id across calls', () => {
    const first = getCartId()
    const second = getCartId()
    expect(second).toBe(first)
  })

  it('persists the id in localStorage under a stable key', () => {
    const id = getCartId()
    expect(localStorage.getItem('gila-cart-id')).toBe(id)
  })

  it('reuses an id already present in localStorage', () => {
    localStorage.setItem('gila-cart-id', 'existing-id')
    expect(getCartId()).toBe('existing-id')
  })
})

describe('formatMoney', () => {
  it('formats a decimal string as USD', () => {
    expect(formatMoney('89.99')).toBe('$89.99')
  })

  it('formats a numeric value as USD', () => {
    expect(formatMoney(10)).toBe('$10.00')
  })

  it('formats zero correctly', () => {
    expect(formatMoney('0.00')).toBe('$0.00')
  })

  it('formats values with three or more decimal digits by rounding to cents', () => {
    expect(formatMoney('19.999')).toBe('$20.00')
  })
})
