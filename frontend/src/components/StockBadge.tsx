export function StockBadge({ stock }: { stock: number }) {
  let colorClass = 'text-accent'
  let label = `${stock} in stock`

  if (stock === 0) {
    colorClass = 'text-danger'
    label = 'Out of stock'
  } else if (stock < 10) {
    colorClass = 'text-warn'
    label = `${stock} left`
  }

  return <span className={`text-xs font-medium ${colorClass}`}>● {label}</span>
}
