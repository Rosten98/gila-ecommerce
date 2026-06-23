import { NavLink, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getCart } from '../lib/api'
import { getCartId } from '../lib/cart'

export function Nav() {
  const cartId = getCartId()
  const { data: cart } = useQuery({
    queryKey: ['cart', cartId],
    queryFn: () => getCart(cartId),
  })
  const itemCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `transition-colors ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link to="/" className="font-display text-xl font-semibold tracking-tight text-ink">
          Gila Market
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium">
          <NavLink to="/" end className={linkClass}>
            Catalog
          </NavLink>
          <NavLink to="/orders" className={linkClass}>
            Orders
          </NavLink>
          <NavLink to="/cart" className={linkClass}>
            <span className="relative">
              Cart
              {itemCount > 0 && (
                <span className="absolute -right-3 -top-2 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {itemCount}
                </span>
              )}
            </span>
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
