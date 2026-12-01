import { useEffect, useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { Link, useNavigate } from 'react-router-dom'
import { api, getErrorMessage, setApiToken } from '../lib/api'
import { useCartStore } from '../store/cartStore'
import { optimizedImageUrl } from '../lib/imageUrl'

export default function Checkout() {
  const navigate = useNavigate()
  const { user } = useUser()
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const cart = useCartStore((state) => state.cart)
  const total = useCartStore((state) => state.getCartTotal())
  const storedCoupon = useCartStore((state) => state.appliedCoupon)
  const setStoredCoupon = useCartStore((state) => state.setAppliedCoupon)
  const clearCart = useCartStore((state) => state.clearCart)
  const [submitting, setSubmitting] = useState(false)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [razorpayAvailable, setRazorpayAvailable] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [couponCode, setCouponCode] = useState(storedCoupon?.code || '')
  const [appliedCoupon, setAppliedCoupon] = useState(storedCoupon)
  const [addresses, setAddresses] = useState([])
  const [saveAddress, setSaveAddress] = useState(true)
  const [legalConsent, setLegalConsent] = useState(false)
  const [marketingConsent, setMarketingConsent] = useState(false)
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    addressLine: '',
    city: '',
    state: '',
    postalCode: '',
    phone: '',
    paymentMethod: 'Cash on delivery',
  })
  const discount = appliedCoupon?.discount || 0
  const originalSubtotal = cart.reduce((sum, item) => sum + Number(item.originalPrice || item.price || 0) * item.quantity, 0)
  const productDiscount = Math.max(0, originalSubtotal - total)
  const shippingCharge = 0
  const gstTax = cart.reduce((sum, item, index) => {
    const lineTotal = Number(item.price || 0) * Number(item.quantity || 1)
    const cartSubtotal = cart.reduce((cartSum, cartItem) => cartSum + Number(cartItem.price || 0) * Number(cartItem.quantity || 1), 0)
    const allocatedDiscount = index === cart.length - 1
      ? Math.max(0, discount - cart.slice(0, -1).reduce((discountSum, cartItem) => {
        const cartLineTotal = Number(cartItem.price || 0) * Number(cartItem.quantity || 1)
        return discountSum + Math.round((discount * cartLineTotal / Math.max(cartSubtotal, 1)) * 100) / 100
      }, 0))
      : Math.round((discount * lineTotal / Math.max(cartSubtotal, 1)) * 100) / 100
    const taxableValue = Math.max(0, lineTotal - allocatedDiscount)
    const gstRate = (taxableValue / Math.max(Number(item.quantity || 1), 1)) <= 1000 ? 5 : 12
    return sum + Math.round((taxableValue * gstRate / (100 + gstRate)) * 100) / 100
  }, 0)
  const codCharge = 0
  const finalTotal = Math.max(0, total - discount)

  useEffect(() => {
    api.get('/payment/config')
      .then(() => setRazorpayAvailable(true))
      .catch(() => {
        setRazorpayAvailable(false)
        setForm((current) => current.paymentMethod === 'Razorpay' ? { ...current, paymentMethod: 'Cash on delivery' } : current)
      })
  }, [])

  useEffect(() => {
    async function loadAddresses() {
      if (!isLoaded || !isSignedIn) return
      const token = await getToken({ skipCache: true })
      if (!token) return
      setApiToken(token)
      const { data } = await api.get('/account/addresses')
      setAddresses(data || [])
    }

    loadAddresses().catch(() => {})
  }, [getToken, isLoaded, isSignedIn])

  function selectAddress(address) {
    setForm((current) => ({ ...current, ...address, paymentMethod: current.paymentMethod }))
  }

  async function applyCoupon() {
    setError('')
    setAppliedCoupon(null)
    if (!couponCode.trim()) return

    try {
      const token = await getToken({ skipCache: true })
      if (!token) throw new Error('Missing auth token.')
      setApiToken(token)
      const { data } = await api.post('/coupons/apply', { couponCode, subtotal: total })
      setAppliedCoupon(data)
      setStoredCoupon(data)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to apply coupon.'))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (cart.length === 0) {
      setError('Your cart is empty.')
      return
    }
    if (!legalConsent) {
      setError('Please accept the required policies before placing your order.')
      return
    }

    setSubmitting(true)
    setError('')
    setMessage('')

    try {
      if (!isLoaded || !isSignedIn) {
        setError('Please sign in again before checkout.')
        return
      }
      const token = await getToken({ skipCache: true })
      if (!token) throw new Error('Missing auth token.')
      setApiToken(token)
      const shippingAddress = {
        fullName: form.fullName,
        addressLine: form.addressLine,
        address: form.addressLine,
        city: form.city,
        state: form.state,
        postalCode: form.postalCode,
        pinCode: form.postalCode,
        phone: form.phone,
      }

      if (saveAddress) {
        await api.post('/account/addresses', shippingAddress).catch(() => {})
      }

      const { data } = await api.post('/orders', {
        items: cart,
        shippingAddress,
        paymentMethod: form.paymentMethod,
        couponCode: appliedCoupon?.code || couponCode,
        legalConsent: { accepted: true, acceptedAt: new Date().toISOString(), policyVersion: '2026-09-10' },
        marketingConsent: { optedIn: marketingConsent, updatedAt: new Date().toISOString() },
      })

      if (form.paymentMethod === 'Razorpay') {
        let paidOrder
        try {
          paidOrder = await handlePayment(data)
        } catch (paymentError) {
          await api.post(`/orders/${data.id}/cancel`, { paymentFailure: true }).catch(() => {})
          throw paymentError
        }
        clearCart()
        setMessage(`Payment successful for order ${paidOrder.id}.`)
        navigate('/order-confirmation', { state: { order: paidOrder } })
      } else {
        clearCart()
        setMessage(`Order ${data.id} placed successfully.`)
        navigate('/order-confirmation', { state: { order: data } })
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, requestError?.message || 'Unable to place order.'))
    } finally {
      setSubmitting(false)
    }
  }

  function loadRazorpayScript() {
    if (window.Razorpay) return Promise.resolve(true)
    return new Promise((resolve) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }

  async function handlePayment(order) {
    const loaded = await loadRazorpayScript()
    let razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID
    if (!loaded) throw new Error('Unable to load Razorpay checkout.')
    if (!razorpayKey) {
      const { data } = await api.get('/payment/config')
      razorpayKey = data.keyId
    }
    if (!razorpayKey) throw new Error('Razorpay key is not configured.')

    setPaymentLoading(true)
    try {
      const { data: gatewayOrder } = await api.post('/payment/create-order', { orderId: order.id, amount: order.total })
      return await new Promise((resolve, reject) => {
        const razorpay = new window.Razorpay({
          key: razorpayKey,
          amount: gatewayOrder.amount,
          currency: gatewayOrder.currency,
          name: 'KOTTNEX',
          description: `Order ${order.id}`,
          order_id: gatewayOrder.order_id,
          prefill: { name: form.fullName, email: user?.primaryEmailAddress?.emailAddress || '', contact: form.phone },
          theme: { color: '#111827' },
          handler: async (response) => {
            try {
              const { data } = await api.post('/payment/verify', { orderId: order.id, ...response })
              if (!data.success) throw new Error('Payment verification failed.')
              resolve(data.order)
            } catch (error) {
              reject(error)
            }
          },
          modal: { ondismiss: () => reject(new Error('Payment was cancelled.')) }
        })
        razorpay.on('payment.failed', (response) => reject(new Error(response.error?.description || 'Payment failed.')))
        razorpay.open()
      })
    } finally {
      setPaymentLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Protected checkout</p>
        <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-slate-950 sm:text-4xl">Complete the final step with your authenticated account.</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <form onSubmit={handleSubmit} className="panel p-5 sm:p-8">
          {addresses.length > 0 && (
            <div className="mb-6">
              <label className="mb-2 block text-sm font-semibold text-slate-700">Saved address</label>
              <select className="input-field" defaultValue="" onChange={(event) => {
                const address = addresses.find((item) => item.id === event.target.value)
                if (address) selectAddress(address)
              }}>
                <option value="">Add new address</option>
                {addresses.map((address) => (
                  <option key={address.id} value={address.id}>{address.fullName}, {address.city}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-700">Full name</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-700">Address</label>
              <input
                type="text"
                value={form.addressLine}
                onChange={(event) => setForm((current) => ({ ...current, addressLine: event.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(event) => setForm((current) => ({ ...current, state: event.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">Postal code</label>
              <input
                type="text"
                value={form.postalCode}
                onChange={(event) => setForm((current) => ({ ...current, postalCode: event.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">Payment method</label>
              <select
                value={form.paymentMethod}
                onChange={(event) => setForm((current) => ({ ...current, paymentMethod: event.target.value }))}
                className="input-field"
              >
                <option>Cash on delivery</option>
                {razorpayAvailable && <option value="Razorpay">Razorpay (UPI / Cards)</option>}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-700">Coupon code</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(event) => {
                    setCouponCode(event.target.value.toUpperCase())
                    setAppliedCoupon(null)
                    setStoredCoupon(null)
                  }}
                  className="input-field"
                  placeholder="KOTTNEX10"
                />
                <button type="button" onClick={applyCoupon} className="btn-secondary px-5">Apply</button>
              </div>
              {appliedCoupon && <p className="mt-2 text-xs font-semibold text-emerald-700">Coupon applied: Rs. {appliedCoupon.discount} off</p>}
            </div>
            <label className="sm:col-span-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} className="h-4 w-4 accent-brand" />
              Save this address
            </label>
            <label className="sm:col-span-2 flex items-start gap-3 text-sm leading-6 text-slate-700">
              <input required type="checkbox" checked={legalConsent} onChange={(event) => setLegalConsent(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-brand" />
              <span>I have read and agree to the <Link to="/terms-and-conditions" target="_blank" className="font-bold text-brand hover:underline">Terms &amp; Conditions</Link>, <Link to="/privacy-policy" target="_blank" className="font-bold text-brand hover:underline">Privacy Policy</Link>, <Link to="/shipping-policy" target="_blank" className="font-bold text-brand hover:underline">Shipping Policy</Link> and <Link to="/return-refund-policy" target="_blank" className="font-bold text-brand hover:underline">Return &amp; Refund Policy</Link>.</span>
            </label>
            <label className="sm:col-span-2 flex items-start gap-3 text-sm leading-6 text-slate-700">
              <input type="checkbox" checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-brand" />
              <span>I would like to receive promotional emails, WhatsApp messages and offers. You can unsubscribe at any time.</span>
            </label>
          </div>

          {error && <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
          {message && <p className="mt-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}

          <button type="submit" disabled={submitting || paymentLoading} className="btn-primary mt-8 w-full disabled:cursor-not-allowed disabled:opacity-60">
            {paymentLoading ? 'Opening payment...' : submitting ? 'Placing order...' : form.paymentMethod === 'Razorpay' ? 'Pay securely' : 'Place order'}
          </button>
        </form>

        <aside className="panel h-fit p-5 sm:p-8">
          <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Order summary</p>
          <h2 className="mt-3 font-display text-3xl font-bold text-slate-950">Ready for conversion.</h2>

          <div className="mt-6 space-y-4">
            {cart.map((item) => (
              <div key={`${item.productId || item.id}-${item.variantId || item.selectedColor || 'default'}-${item.selectedSize || item.size}`} className="flex items-center gap-4 rounded-[1.5rem] bg-sand-50 p-4">
                <img src={optimizedImageUrl(item.image, 128)} alt={item.name} width="128" height="128" loading="lazy" className="h-16 w-16 rounded-2xl object-cover" />
                <div className="flex-1">
                  <p className="font-semibold text-slate-900">{item.name}</p>
                  <p className="text-sm text-slate-500">
                    {item.selectedColor || 'Default'} / {item.selectedSize || item.size} x {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-semibold text-slate-900">Rs. {item.price * item.quantity}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-sand-200 pt-5">
            <div className="space-y-3 text-base text-slate-950">
              <div className="flex items-center justify-between"><span>Subtotal</span><b>Rs. {originalSubtotal}</b></div>
              <div className="flex items-center justify-between"><span>Discount</span><b>-Rs. {productDiscount}</b></div>
              {discount > 0 && <div className="flex items-center justify-between text-emerald-700"><span>Coupon Discount ({appliedCoupon?.code})</span><b>-Rs. {discount}</b></div>}
              <div className="flex items-center justify-between"><span>Shipping Charge</span><b>Rs. {shippingCharge}</b></div>
              <div className="flex items-center justify-between"><span>GST/Tax (included)</span><b>Rs. {gstTax.toFixed(2)}</b></div>
              <div className="flex items-center justify-between"><span>COD Charge</span><b>Rs. {codCharge}</b></div>
              <div className="flex items-center justify-between border-t border-sand-200 pt-4 font-display text-2xl font-black">
                <span>Grand Total</span>
                <span>Rs. {finalTotal + shippingCharge + codCharge}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
