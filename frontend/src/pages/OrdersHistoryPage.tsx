import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { listOrders } from '../lib/api'
import { formatMoney, getCartId } from '../lib/cart'

export function OrdersHistoryPage() {
  const cartId = getCartId()
  const ordersQuery = useQuery({
    queryKey: ['orders', cartId],
    queryFn: () => listOrders(cartId),
  })

  if (ordersQuery.isPending) {
    return <p className="text-sm text-muted">Loading orders…</p>
  }

  const orders = ordersQuery.data ?? []

  if (orders.length === 0) {
    return (
      <div className="rounded border border-dashed border-line bg-surface p-10 text-center">
        <p className="font-medium text-ink">No orders yet.</p>
        <Link to="/" className="mt-2 inline-block text-sm font-medium text-accent hover:underline">
          Browse the catalog
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold text-ink">Order history</h1>
      <div className="divide-y divide-line rounded border border-line bg-surface">
        {orders.map((order) => (
          <Link
            key={order.id}
            to={`/orders/${order.id}`}
            className="flex items-center justify-between p-4 hover:bg-paper"
          >
            <div>
              <p className="font-medium text-ink">Order #{order.id}</p>
              <p className="text-xs text-muted">
                {new Date(order.created_at).toLocaleString()} · {order.items.length} item(s)
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-ink">
              {formatMoney(order.total_amount)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
