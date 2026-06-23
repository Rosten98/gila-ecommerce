import { formatMoney } from '../lib/cart'

export function PriceTag({ sku, price }: { sku: string; price: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded border border-line bg-surface px-2 py-1 font-mono text-xs">
      <span className="text-muted">{sku}</span>
      <span className="font-semibold text-ink">{formatMoney(price)}</span>
    </div>
  )
}
