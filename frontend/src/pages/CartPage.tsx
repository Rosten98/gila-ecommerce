import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, checkout, getCart, removeCartItem, updateCartItem } from '../lib/api'
import { formatMoney, getCartId } from '../lib/cart'
import { PriceTag } from '../components/PriceTag'

export function CartPage() {
  const cartId = getCartId()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const cartQuery = useQuery({ queryKey: ['cart', cartId], queryFn: () => getCart(cartId) })

  const updateMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: number; quantity: number }) =>
      updateCartItem(cartId, itemId, quantity),
    onSuccess: (cart) => queryClient.setQueryData(['cart', cartId], cart),
  })

  const removeMutation = useMutation({
    mutationFn: (itemId: number) => removeCartItem(cartId, itemId),
    onSuccess: (cart) => queryClient.setQueryData(['cart', cartId], cart),
  })

  const checkoutMutation = useMutation({
    mutationFn: () => checkout(cartId),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] })
      queryClient.invalidateQueries({ queryKey: ['products-search'] })
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      navigate(`/orders/${order.id}`)
    },
  })

  if (cartQuery.isPending) {
    return <p className="text-sm text-muted">Loading cart…</p>
  }

  const cart = cartQuery.data
  if (!cart || cart.items.length === 0) {
    return (
      <div className="rounded border border-dashed border-line bg-surface p-10 text-center">
        <p className="font-medium text-ink">Your cart is empty.</p>
        <Link to="/" className="mt-2 inline-block text-sm font-medium text-accent hover:underline">
          Browse the catalog
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold text-ink">Your cart</h1>

      <div className="divide-y divide-line rounded border border-line bg-surface">
        {cart.items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-4 p-4">
            <div className="flex-1">
              <p className="font-medium text-ink">{item.product_name}</p>
              <PriceTag sku={item.product_sku} price={item.unit_price} />
            </div>
            <input
              type="number"
              min={1}
              value={item.quantity}
              onChange={(e) => {
                const quantity = Math.max(1, Number(e.target.value))
                updateMutation.mutate({ itemId: item.id, quantity })
              }}
              className="w-16 rounded border border-line bg-paper px-2 py-1.5 text-sm"
            />
            <span className="w-20 text-right font-mono text-sm font-semibold text-ink">
              {formatMoney(item.line_total)}
            </span>
            <button
              onClick={() => removeMutation.mutate(item.id)}
              className="text-xs font-medium text-danger hover:underline"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      {(updateMutation.isError || checkoutMutation.isError) && (
        <p className="text-sm text-danger">
          {(updateMutation.error ?? checkoutMutation.error) instanceof ApiError
            ? (updateMutation.error ?? checkoutMutation.error)?.message
            : 'Something went wrong.'}
        </p>
      )}

      <div className="flex items-center justify-between rounded border border-line bg-surface p-4">
        <span className="text-sm font-medium text-muted">Total</span>
        <span className="font-mono text-lg font-semibold text-ink">
          {formatMoney(cart.total)}
        </span>
      </div>

      <button
        onClick={() => checkoutMutation.mutate()}
        disabled={checkoutMutation.isPending}
        className="rounded bg-accent px-4 py-3 text-sm font-medium text-white hover:bg-accent-dark disabled:opacity-50"
      >
        {checkoutMutation.isPending ? 'Placing order…' : 'Checkout (fake payment)'}
      </button>
    </div>
  )
}
