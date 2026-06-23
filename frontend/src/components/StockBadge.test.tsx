import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StockBadge } from './StockBadge'

describe('StockBadge', () => {
  it('shows "Out of stock" and the danger color at zero', () => {
    render(<StockBadge stock={0} />)
    const badge = screen.getByText(/Out of stock/)
    expect(badge).toBeInTheDocument()
    expect(badge.className).toContain('text-danger')
  })

  it('shows a low-stock warning under 10 units', () => {
    render(<StockBadge stock={5} />)
    const badge = screen.getByText('● 5 left')
    expect(badge.className).toContain('text-warn')
  })

  it('shows normal in-stock styling at 10 or more units', () => {
    render(<StockBadge stock={10} />)
    const badge = screen.getByText('● 10 in stock')
    expect(badge.className).toContain('text-accent')
  })

  it('treats 9 as low stock and 10 as the boundary into normal stock', () => {
    render(<StockBadge stock={9} />)
    expect(screen.getByText('● 9 left').className).toContain('text-warn')
  })
})
