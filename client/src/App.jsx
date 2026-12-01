import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import Home from './pages/Home'
import PrivacyBanner from './components/PrivacyBanner'

const Products = lazy(() => import('./pages/Products'))
const ProductDetail = lazy(() => import('./pages/ProductDetail'))
const Cart = lazy(() => import('./pages/Cart'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Account = lazy(() => import('./pages/Account'))
const Checkout = lazy(() => import('./pages/Checkout'))
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'))
const Wishlist = lazy(() => import('./pages/Wishlist'))
const Admin = lazy(() => import('./pages/Admin'))
const PolicyPage = lazy(() => import('./pages/PolicyPage'))
const CompanyPage = lazy(() => import('./pages/CompanyPage'))

function ScrollToTop() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, search])

  return null
}

function AppLayout({ children }) {
  return (
    <div className="min-h-screen bg-cream text-slate-900">
      <div className="fixed inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(circle_at_top,_rgba(194,122,78,0.18),_transparent_45%),linear-gradient(180deg,_#fff9f0_0%,_#fffdf8_50%,_#ffffff_100%)]" />
      <Header />
      <main>{children}</main>
      <Footer />
      <PrivacyBanner />
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div className="min-h-screen bg-cream" aria-busy="true" />}>
      <Routes>
      <Route path="/" element={<AppLayout><Home /></AppLayout>} />
      <Route path="/products" element={<AppLayout><Products /></AppLayout>} />
      <Route path="/products/:id" element={<AppLayout><ProductDetail /></AppLayout>} />
      <Route path="/cart" element={<AppLayout><Cart /></AppLayout>} />
      <Route path="/wishlist" element={<AppLayout><Wishlist /></AppLayout>} />
      <Route path="/privacy-policy" element={<AppLayout><PolicyPage type="privacy" /></AppLayout>} />
      <Route path="/terms-and-conditions" element={<AppLayout><PolicyPage type="terms" /></AppLayout>} />
      <Route path="/return-refund-policy" element={<AppLayout><PolicyPage type="returns" /></AppLayout>} />
      <Route path="/coupon-discount-policy" element={<AppLayout><CompanyPage type="coupons" /></AppLayout>} />
      <Route path="/cancellation-policy" element={<AppLayout><PolicyPage type="cancellation" /></AppLayout>} />
      <Route path="/shipping-policy" element={<AppLayout><PolicyPage type="shipping" /></AppLayout>} />
      <Route path="/about-us" element={<AppLayout><PolicyPage type="about" /></AppLayout>} />
      <Route path="/contact-us" element={<AppLayout><PolicyPage type="contact" /></AppLayout>} />
      <Route path="/cookie-preferences" element={<AppLayout><PolicyPage type="cookies" /></AppLayout>} />
      <Route path="/login/*" element={<AppLayout><Login /></AppLayout>} />
      <Route path="/register/*" element={<AppLayout><Register /></AppLayout>} />
      <Route
        path="/account"
        element={
          <AppLayout>
            <ProtectedRoute>
              <Account />
            </ProtectedRoute>
          </AppLayout>
        }
      />
      <Route
        path="/checkout"
        element={
          <AppLayout>
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          </AppLayout>
        }
      />
      <Route path="/order-confirmation" element={<AppLayout><OrderConfirmation /></AppLayout>} />
      <Route
        path="/admin"
        element={
          <AppLayout>
            <ProtectedRoute>
              <AdminRoute>
                <Admin />
              </AdminRoute>
            </ProtectedRoute>
          </AppLayout>
        }
      />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </>
  )
}
