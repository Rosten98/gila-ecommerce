import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, createProduct, getProduct, listCategories, updateProduct } from '../lib/api'
import type { Product, ProductInput } from '../lib/types'

const emptyForm: ProductInput = {
  name: '',
  sku: '',
  description: '',
  category: '',
  price: '',
  stock: 0,
  weight_kg: null,
}

function toFormInput(product: Product): ProductInput {
  return {
    name: product.name,
    sku: product.sku,
    description: product.description,
    category: product.category,
    price: product.price,
    stock: product.stock,
    weight_kg: product.weight_kg,
  }
}

export function ProductFormPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const productId = id ? Number(id) : undefined

  const productQuery = useQuery({
    queryKey: ['product', productId],
    queryFn: () => getProduct(productId as number),
    enabled: isEditing,
  })

  if (isEditing && productQuery.isPending) {
    return <p className="text-sm text-muted">Loading product…</p>
  }
  if (isEditing && productQuery.isError) {
    return <p className="text-sm text-danger">Could not load this product.</p>
  }

  return (
    <ProductForm
      key={id ?? 'new'}
      isEditing={isEditing}
      productId={productId}
      initialProduct={productQuery.data ?? null}
    />
  )
}

function ProductForm({
  isEditing,
  productId,
  initialProduct,
}: {
  isEditing: boolean
  productId: number | undefined
  initialProduct: Product | null
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [form, setForm] = useState<ProductInput>(() =>
    initialProduct ? toFormInput(initialProduct) : emptyForm,
  )
  const [weightInput, setWeightInput] = useState(() => initialProduct?.weight_kg ?? '')

  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: ProductInput = {
        ...form,
        weight_kg: weightInput.trim() === '' ? null : weightInput,
      }
      return isEditing ? updateProduct(productId as number, payload) : createProduct(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products-search'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      navigate('/')
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    saveMutation.mutate()
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-2xl font-semibold text-ink">
        {isEditing ? 'Edit product' : 'New product'}
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <Field label="Name">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded border border-line bg-surface px-3 py-2 text-sm"
          />
        </Field>

        <Field label="SKU">
          <input
            required
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
            className="w-full rounded border border-line bg-surface px-3 py-2 font-mono text-sm"
          />
        </Field>

        <Field label="Description">
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
            className="w-full rounded border border-line bg-surface px-3 py-2 text-sm"
          />
        </Field>

        <Field label="Category">
          <input
            list="category-options"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            placeholder="Uncategorized"
            className="w-full rounded border border-line bg-surface px-3 py-2 text-sm"
          />
          <datalist id="category-options">
            {categoriesQuery.data?.map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>

        <div className="flex gap-4">
          <Field label="Price (USD)">
            <input
              required
              inputMode="decimal"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="0.00"
              className="w-full rounded border border-line bg-surface px-3 py-2 font-mono text-sm"
            />
          </Field>
          <Field label="Stock">
            <input
              required
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
              className="w-full rounded border border-line bg-surface px-3 py-2 font-mono text-sm"
            />
          </Field>
          <Field label="Weight (kg)">
            <input
              inputMode="decimal"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder="optional"
              className="w-full rounded border border-line bg-surface px-3 py-2 font-mono text-sm"
            />
          </Field>
        </div>

        {saveMutation.isError && (
          <p className="text-sm text-danger">
            {saveMutation.error instanceof ApiError
              ? saveMutation.error.message
              : 'Could not save product.'}
          </p>
        )}

        <div className="mt-2 flex gap-3">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark disabled:opacity-50"
          >
            {saveMutation.isPending ? 'Saving…' : isEditing ? 'Save changes' : 'Create product'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}
