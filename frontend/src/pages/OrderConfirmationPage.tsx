import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getOrder } from '../lib/api'
import { formatMoney } from '../lib/cart'
import { PriceTag } from '../components/PriceTag'

export function OrderConfirmationPage() {
  const { id } = useParams()
  const orderQuery = useQuery({
    queryKey: ['order', id],
    queryFn: () => getOrder(Number(id)),
  })

  if (orderQuery.isPending) {
    return <p className="text-sm text-muted">Loading order…</p>
  }
  if (orderQuery.isError || !orderQuery.data) {
    return <p className="text-sm text-danger">Order not found.</p>
  }

  const order = orderQuery.data

  return (
    <div className="mx-auto max-w-xl">
      <div className="rounded border border-line bg-surface p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-accent">
          Order confirmed
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-ink">Order #{order.id}</h1>
        <p className="mt-1 font-mono text-xs text-muted">
          {order.payment_reference} · {new Date(order.created_at).toLocaleString()}
        </p>

        <div className="mt-6 divide-y divide-line">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-medium text-ink">{item.product_name}</p>
                <PriceTag sku={item.product_sku} price={item.unit_price} />
              </div>
              <span className="text-sm text-muted">x{item.quantity}</span>
              <span className="font-mono text-sm font-semibold text-ink">
                {formatMoney(item.line_total)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <span className="font-medium text-ink">Total paid</span>
          <span className="font-mono text-lg font-semibold text-ink">
            {formatMoney(order.total_amount)}
          </span>
        </div>
      </div>

      <Link to="/" className="mt-4 inline-block text-sm font-medium text-accent hover:underline">
        Continue shopping
      </Link>
    </div>
  )
}
