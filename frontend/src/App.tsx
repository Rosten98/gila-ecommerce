import { Route, Routes } from 'react-router-dom'
import { Nav } from './components/Nav'
import { ProductsPage } from './pages/ProductsPage'
import { ProductFormPage } from './pages/ProductFormPage'
import { CartPage } from './pages/CartPage'
import { OrdersHistoryPage } from './pages/OrdersHistoryPage'
import { OrderConfirmationPage } from './pages/OrderConfirmationPage'

export default function App() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Routes>
          <Route path="/" element={<ProductsPage />} />
          <Route path="/products/new" element={<ProductFormPage />} />
          <Route path="/products/:id/edit" element={<ProductFormPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/orders" element={<OrdersHistoryPage />} />
          <Route path="/orders/:id" element={<OrderConfirmationPage />} />
        </Routes>
      </main>
    </div>
  )
}
