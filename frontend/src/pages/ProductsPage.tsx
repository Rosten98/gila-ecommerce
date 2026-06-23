import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ApiError,
  deleteProduct,
  addCartItem,
  importProducts,
  listCategories,
  searchProducts,
} from '../lib/api'
import { getCartId } from '../lib/cart'
import { useDebouncedValue } from '../lib/useDebouncedValue'
import { ProductCard } from '../components/ProductCard'
import type { ImportReport } from '../lib/types'

const PAGE_SIZE = 12

export function ProductsPage() {
  const cartId = getCartId()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [skip, setSkip] = useState(0)
  const [importReport, setImportReport] = useState<ImportReport | null>(null)

  const debouncedQ = useDebouncedValue(q)
  const debouncedMinPrice = useDebouncedValue(minPrice)
  const debouncedMaxPrice = useDebouncedValue(maxPrice)

  const filters = {
    q: debouncedQ || undefined,
    category: category || undefined,
    min_price: debouncedMinPrice || undefined,
    max_price: debouncedMaxPrice || undefined,
    skip,
    limit: PAGE_SIZE,
  }

  const searchQuery = useQuery({
    queryKey: ['products-search', filters],
    queryFn: () => searchProducts(filters),
  })

  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })

  function invalidateCatalog() {
    queryClient.invalidateQueries({ queryKey: ['products-search'] })
    queryClient.invalidateQueries({ queryKey: ['categories'] })
  }

  const addToCartMutation = useMutation({
    mutationFn: ({ productId, quantity }: { productId: number; quantity: number }) =>
      addCartItem(cartId, productId, quantity),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart', cartId] }),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: invalidateCatalog,
  })

  const importMutation = useMutation({
    mutationFn: importProducts,
    onSuccess: (report) => {
      setImportReport(report)
      invalidateCatalog()
    },
  })

  function handleImportFile(file: File | undefined) {
    if (!file) return
    importMutation.mutate(file)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const results = searchQuery.data
  const hasFilters = Boolean(q || category || minPrice || maxPrice)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Catalog</h1>
          <p className="text-sm text-muted">Browse, search, and manage inventory.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => handleImportFile(e.target.files?.[0])}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={importMutation.isPending}
            className="rounded border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-paper disabled:opacity-50"
          >
            {importMutation.isPending ? 'Importing…' : 'Import CSV'}
          </button>
          <Link
            to="/products/new"
            className="rounded bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-dark"
          >
            New product
          </Link>
        </div>
      </div>

      {importReport && (
        <div className="rounded border border-line bg-surface p-4 text-sm">
          <div className="flex items-center justify-between">
            <p className="font-medium text-ink">
              Imported {importReport.imported}, updated {importReport.updated}, skipped{' '}
              {importReport.skipped}
              {importReport.errors.length > 0 && `, ${importReport.errors.length} row error(s)`}
            </p>
            <button onClick={() => setImportReport(null)} className="text-muted hover:text-ink">
              Dismiss
            </button>
          </div>
          {importReport.errors.length > 0 && (
            <ul className="mt-2 max-h-32 list-disc space-y-0.5 overflow-y-auto pl-5 text-muted">
              {importReport.errors.map((err) => (
                <li key={err.row}>
                  Row {err.row}: {err.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded border border-line bg-surface p-4">
        <div className="flex-1 min-w-[180px]">
          <label className="mb-1 block text-xs font-medium text-muted">Search</label>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setSkip(0)
            }}
            placeholder="Name, SKU, or description"
            className="w-full rounded border border-line bg-paper px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Category</label>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              setSkip(0)
            }}
            className="rounded border border-line bg-paper px-3 py-2 text-sm"
          >
            <option value="">All</option>
            {categoriesQuery.data?.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Min price</label>
          <input
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value)
              setSkip(0)
            }}
            inputMode="decimal"
            className="w-24 rounded border border-line bg-paper px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Max price</label>
          <input
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value)
              setSkip(0)
            }}
            inputMode="decimal"
            className="w-24 rounded border border-line bg-paper px-3 py-2 text-sm"
          />
        </div>
        {hasFilters && (
          <button
            onClick={() => {
              setQ('')
              setCategory('')
              setMinPrice('')
              setMaxPrice('')
              setSkip(0)
            }}
            className="text-sm font-medium text-muted hover:text-ink"
          >
            Clear filters
          </button>
        )}
      </div>

      {searchQuery.isPending && <p className="text-sm text-muted">Loading catalog…</p>}

      {searchQuery.isError && (
        <p className="text-sm text-danger">
          Couldn't load products:{' '}
          {searchQuery.error instanceof ApiError ? searchQuery.error.message : 'unknown error'}
        </p>
      )}

      {results && results.items.length === 0 && (
        <div className="rounded border border-dashed border-line bg-surface p-10 text-center">
          <p className="font-medium text-ink">No products match these filters.</p>
          <p className="mt-1 text-sm text-muted">Try clearing a filter or import a CSV.</p>
        </div>
      )}

      {results && results.items.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isAddingToCart={addToCartMutation.isPending}
                onAddToCart={(quantity) =>
                  addToCartMutation.mutate({ productId: product.id, quantity })
                }
                onDelete={() => {
                  if (window.confirm(`Delete "${product.name}"?`)) {
                    deleteMutation.mutate(product.id)
                  }
                }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between text-sm text-muted">
            <span>
              {results.total === 0
                ? 'No results'
                : `${skip + 1}-${Math.min(skip + PAGE_SIZE, results.total)} of ${results.total}`}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))}
                disabled={skip === 0}
                className="rounded border border-line px-3 py-1.5 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setSkip(skip + PAGE_SIZE)}
                disabled={skip + PAGE_SIZE >= results.total}
                className="rounded border border-line px-3 py-1.5 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {addToCartMutation.isError && (
        <p className="text-sm text-danger">
          {addToCartMutation.error instanceof ApiError
            ? addToCartMutation.error.message
            : 'Could not add item to cart.'}
        </p>
      )}
      {deleteMutation.isError && (
        <p className="text-sm text-danger">
          {deleteMutation.error instanceof ApiError
            ? deleteMutation.error.message
            : 'Could not delete product.'}
        </p>
      )}
    </div>
  )
}
