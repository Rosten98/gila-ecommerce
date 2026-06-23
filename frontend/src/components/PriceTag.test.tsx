import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PriceTag } from './PriceTag'

describe('PriceTag', () => {
  it('renders the SKU and formatted price', () => {
    render(<PriceTag sku="RS-001" price="89.99" />)
    expect(screen.getByText('RS-001')).toBeInTheDocument()
    expect(screen.getByText('$89.99')).toBeInTheDocument()
  })
})
