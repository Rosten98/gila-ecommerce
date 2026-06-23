import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  createProduct,
  deleteProduct,
  importProducts,
  searchProducts,
} from './api'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('apiFetch error handling', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves with parsed JSON on success', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ id: 1, name: 'Widget' }))
    const product = await createProduct({
      name: 'Widget',
      sku: 'W-1',
      description: '',
      category: '',
      price: '10.00',
      stock: 1,
      weight_kg: null,
    })
    expect(product).toEqual({ id: 1, name: 'Widget' })
  })

  it('throws ApiError with the backend detail string on a 409', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({ detail: "Product with sku 'W-1' already exists" }, 409),
    )
    await expect(
      createProduct({
        name: 'Widget',
        sku: 'W-1',
        description: '',
        category: '',
        price: '10.00',
        stock: 1,
        weight_kg: null,
      }),
    ).rejects.toMatchObject({
      message: "Product with sku 'W-1' already exists",
      status: 409,
    })
  })

  it('formats pydantic validation error arrays into a readable message', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse(
        {
          detail: [
            { loc: ['body', 'price'], msg: 'Input should be greater than or equal to 0' },
          ],
        },
        422,
      ),
    )
    await expect(
      createProduct({
        name: 'Widget',
        sku: 'W-1',
        description: '',
        category: '',
        price: '-1',
        stock: 1,
        weight_kg: null,
      }),
    ).rejects.toMatchObject({
      message: 'price: Input should be greater than or equal to 0',
      status: 422,
    })
  })

  it('falls back to statusText when the error body is not JSON', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response('not json', { status: 500, statusText: 'Internal Server Error' }),
    )
    await expect(deleteProduct(1)).rejects.toBeInstanceOf(ApiError)
  })

  it('returns undefined for a 204 No Content response', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(deleteProduct(1)).resolves.toBeUndefined()
  })
})

describe('request construction', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ items: [], total: 0, skip: 0, limit: 50 }),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('omits undefined and empty-string filters from the query string', async () => {
    await searchProducts({ q: 'mouse', category: undefined, min_price: '', max_price: undefined })
    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/products/search?q=mouse')
  })

  it('includes all provided filters in the query string', async () => {
    await searchProducts({ q: 'mouse', category: 'Electronics', min_price: '10', skip: 5 })
    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/products/search?q=mouse&category=Electronics&min_price=10&skip=5')
  })

  it('does not set a Content-Type header for multipart file uploads', async () => {
    const file = new File(['name,sku,price,stock\n'], 'products.csv', { type: 'text/csv' })
    await importProducts(file)
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = init?.headers as Record<string, string> | undefined
    expect(headers?.['Content-Type']).toBeUndefined()
  })

  it('sets a JSON Content-Type header for regular requests', async () => {
    await searchProducts({ q: 'mouse' })
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = init?.headers as Record<string, string> | undefined
    expect(headers?.['Content-Type']).toBe('application/json')
  })
})
