import { useEffect, useState } from 'react'
import { useAuth, useClerk, useUser } from '@clerk/clerk-react'
import { ChevronRight, FileText, Home, LogOut, MapPin, Package, RotateCcw, ShieldCheck, WalletCards, X } from 'lucide-react'
import { api, getErrorMessage, setApiToken, setApiUserEmail } from '../lib/api'
import { optimizedImageUrl } from '../lib/imageUrl'

const sections = [
  { id: 'orders', label: 'My Orders', icon: Package },
  { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
  { id: 'payments', label: 'Payment Methods', icon: WalletCards },
  { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
]

const shipmentSteps = ['Confirmed', 'Packed', 'Shipped', 'Out For Delivery', 'Delivered']

function deliveryMessage(order) {
  if (order.status === 'Delivered') return 'Delivered'
  if (order.deliveryDate) return `Arriving by ${new Date(order.deliveryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
  if (['Shipped', 'Out For Delivery'].includes(order.status)) return order.status === 'Out For Delivery' ? 'Arriving today' : 'In transit'
  return 'Order is being prepared'
}

export default function Account() {
  const { user } = useUser()
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const { signOut } = useClerk()
  const [orders, setOrders] = useState([])
  const [addresses, setAddresses] = useState([])
  const [returns, setReturns] = useState([])
  const [reviewedProductIds, setReviewedProductIds] = useState([])
  const [activeSection, setActiveSection] = useState('orders')
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reviewDrafts, setReviewDrafts] = useState({})
  const [submittingReview, setSubmittingReview] = useState('')
  const [addressForm, setAddressForm] = useState({ fullName: '', addressLine: '', city: '', state: '', postalCode: '', phone: '' })
  const [returnForm, setReturnForm] = useState({ orderId: '', reason: '' })
  const [trackingOrderId, setTrackingOrderId] = useState('')

  useEffect(() => {
    let active = true

    async function loadOrders() {
      if (!isLoaded) return
      if (!isSignedIn) {
        setLoadingOrders(false)
        return
      }

      try {
        const token = await getToken({ skipCache: true })
        if (!token) throw new Error('Missing auth token.')
        setApiToken(token)
        setApiUserEmail(user?.primaryEmailAddress?.emailAddress || '')
        const [ordersResponse, addressesResponse, returnsResponse, reviewsResponse] = await Promise.all([
          api.get('/orders/my'), api.get('/account/addresses'), api.get('/account/returns'), api.get('/reviews/mine'),
        ])
        if (active) {
          setOrders(ordersResponse.data)
          setAddresses(addressesResponse.data)
          setReturns(returnsResponse.data)
          setReviewedProductIds((reviewsResponse.data || []).map((review) => String(review.productId)))
        }
      } catch (requestError) {
        if (active) {
          setError(getErrorMessage(requestError, 'Unable to load orders.'))
        }
      } finally {
        if (active) {
          setLoadingOrders(false)
        }
      }
    }

    loadOrders()
    const refreshInterval = window.setInterval(loadOrders, 30000)

    return () => {
      active = false
      window.clearInterval(refreshInterval)
    }
  }, [getToken, isLoaded, isSignedIn, user])

  async function saveAddress(event) {
    event.preventDefault()
    try {
      const { data } = await api.post('/account/addresses', addressForm)
      setAddresses((current) => [...current, data])
      setAddressForm({ fullName: '', addressLine: '', city: '', state: '', postalCode: '', phone: '' })
      setMessage('Address saved.')
    } catch (requestError) { setError(getErrorMessage(requestError, 'Unable to save address.')) }
  }

  async function removeAddress(addressId) {
    try { await api.delete(`/account/addresses/${addressId}`); setAddresses((current) => current.filter((item) => item.id !== addressId)) }
    catch (requestError) { setError(getErrorMessage(requestError, 'Unable to remove address.')) }
  }

  async function requestReturn(event) {
    event.preventDefault()
    try {
      const { data } = await api.post('/account/returns', returnForm)
      setReturns((current) => [data, ...current]); setReturnForm({ orderId: '', reason: '' }); setMessage('Return request submitted.')
    } catch (requestError) { setError(getErrorMessage(requestError, 'Unable to submit return request.')) }
  }

  async function refreshOrders() {
    try {
      const { data } = await api.get('/orders/my')
      setOrders(data)
    } catch (requestError) { setError(getErrorMessage(requestError, 'Unable to refresh order tracking.')) }
  }

  async function cancelOrder(orderId) {
    try {
      const { data } = await api.post(`/orders/${orderId}/cancel`)
      setOrders((current) => current.map((order) => order.id === orderId ? data : order))
      setMessage('Order cancelled successfully.')
    } catch (requestError) { setError(getErrorMessage(requestError, 'Unable to cancel order.')) }
  }

  async function openInvoice(orderId) {
    const invoiceWindow = window.open('about:blank', '_blank')
    try {
      const { data } = await api.get(`/admin/orders/${orderId}/invoice`, { responseType: 'blob' })
      const invoiceUrl = URL.createObjectURL(data)
      if (invoiceWindow) invoiceWindow.location.href = invoiceUrl
      else window.location.href = invoiceUrl
      window.setTimeout(() => URL.revokeObjectURL(invoiceUrl), 60000)
    } catch (requestError) {
      invoiceWindow?.close()
      setError(getErrorMessage(requestError, 'Unable to open invoice.'))
    }
  }

  function reviewKey(orderId, item) {
    return `${orderId}-${item.productId || item.id}`
  }

  function updateReviewDraft(key, field, value) {
    setReviewDrafts((current) => ({
      ...current,
      [key]: {
        rating: 5,
        title: '',
        comment: '',
        files: [],
        ...(current[key] || {}),
        [field]: value,
      },
    }))
  }

  async function submitReview(order, item) {
    const key = reviewKey(order.id, item)
    const draft = reviewDrafts[key] || { rating: 5 }
    const formData = new FormData()
    formData.append('productId', item.productId || item.id)
    formData.append('rating', draft.rating || 5)
    formData.append('title', draft.title || '')
    formData.append('comment', draft.comment || '')
    formData.append('customerName', user?.fullName || user?.firstName || '')
    ;[...(draft.files || [])].slice(0, 5).forEach((file) => formData.append('images', file))

    try {
      setSubmittingReview(key)
      setError('')
      setMessage('')
      const token = await getToken({ skipCache: true })
      if (!token) throw new Error('Missing auth token.')
      setApiToken(token)
        setApiUserEmail(user?.primaryEmailAddress?.emailAddress || '')
      const { data } = await api.post('/reviews', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setMessage('Review published successfully.')
      setReviewedProductIds((current) => [...new Set([...current, String(data.productId)])])
      setReviewDrafts((current) => ({ ...current, [key]: { rating: 5, title: '', comment: '', files: [] } }))
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to submit review.'))
    } finally {
      setSubmittingReview('')
    }
  }

  const currentTitle = sections.find((item) => item.id === activeSection)?.label
  const inputClass = 'input-field w-full'

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="border-b border-sand-200 pb-7">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand">KOTTNEX account</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="font-display text-4xl font-bold text-slate-950">Hello, {user?.firstName || 'there'}</h1><p className="mt-1 text-sm text-slate-600">{user?.primaryEmailAddress?.emailAddress}</p></div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-600"><ShieldCheck size={18} className="text-emerald-600" /> Secure account</div>
        </div>
      </section>

      <div className="mt-7 grid gap-7 lg:grid-cols-[15rem_1fr]">
        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1" aria-label="Account navigation">
            {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActiveSection(id)} className={`flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-bold transition ${activeSection === id ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 hover:bg-sand-100'}`}><Icon size={17} />{label}</button>)}
          </nav>
          <button type="button" onClick={() => signOut({ redirectUrl: '/' })} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-bold text-red-700 hover:bg-red-50"><LogOut size={17} />Logout</button>
        </aside>

        <section className="min-w-0">
          <div className="mb-5 flex items-center gap-3"><span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand"><Home size={19} /></span><h2 className="font-display text-3xl font-bold text-slate-950">{currentTitle}</h2></div>
          {error && <p className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {message && <p className="mb-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}

          {activeSection === 'orders' && <div className="space-y-4">
          <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Recent orders</p>
          <p className="mt-2 text-base font-semibold text-slate-700">Track purchases from your dashboard.</p>

          {loadingOrders ? (
            <p className="mt-6 text-sm text-slate-500">Loading orders...</p>
          ) : error ? (
            <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
          ) : orders.length === 0 ? (
            <p className="mt-6 text-sm leading-7 text-slate-600">No orders yet. Once checkout is completed, they will appear here automatically.</p>
          ) : (
            <div className="mt-6 space-y-4">
              {orders.map((order) => {
                const isTracking = trackingOrderId === order.id
                return <article key={order.id} className="border border-sand-200 bg-white p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3"><span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Package size={20} /></span><div><p className="text-base font-bold text-emerald-700">{deliveryMessage(order)}</p><p className="mt-0.5 text-sm text-slate-600">Order {order.id}</p></div></div>
                    <span className="rounded-full bg-sand-100 px-3 py-1 text-xs font-bold text-slate-700">{order.status}</span>
                  </div>
                  <div className="mt-4 overflow-hidden rounded-lg border border-sand-200 bg-sand-50">
                    {(order.items || []).map((item) => <div key={`${order.id}-${item.productId || item.id}`} className="flex items-center gap-3 p-3 sm:p-4">
                      {item.image ? <img src={optimizedImageUrl(item.image, 128)} alt="" width="128" height="128" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg bg-white object-cover" /> : <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-white"><Package size={20} /></span>}
                      <div className="min-w-0 flex-1"><p className="truncate font-bold text-slate-950">{item.name}</p><p className="mt-1 text-sm text-slate-600">{[item.selectedColor, item.selectedSize].filter(Boolean).join(' · ') || `${item.quantity} item`}</p>{order.courier && <p className="mt-1 text-xs font-semibold text-slate-500">{order.courier}{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</p>}</div><ChevronRight className="shrink-0 text-slate-500" size={20} />
                    </div>)}
                    <div className="grid grid-cols-2 gap-2 border-t border-sand-200 bg-white p-3 sm:grid-cols-3"><button type="button" onClick={() => { setTrackingOrderId(isTracking ? '' : order.id); refreshOrders() }} className="inline-flex items-center justify-center gap-2 rounded-lg border border-sand-300 px-3 py-2.5 text-sm font-bold text-slate-800"><MapPin size={16} />Track item</button>{order.status === 'Delivered' ? <><button type="button" onClick={() => openInvoice(order.id)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-sand-300 px-3 py-2.5 text-sm font-bold text-slate-800"><FileText size={16} />Invoice</button><button type="button" onClick={() => { setActiveSection('returns'); setReturnForm((current) => ({ ...current, orderId: order.id })) }} className="inline-flex items-center justify-center gap-2 rounded-lg border border-sand-300 px-3 py-2.5 text-sm font-bold text-slate-800"><RotateCcw size={16} />Return item</button></> : !['Cancelled', 'Returned', 'Refunded'].includes(order.status) ? <button type="button" onClick={() => cancelOrder(order.id)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-sand-300 px-3 py-2.5 text-sm font-bold text-slate-800"><X size={16} />Cancel order</button> : <span />}<a href="mailto:support@kottnex.com" className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg border border-sand-300 px-3 py-2.5 text-sm font-bold text-slate-800 sm:col-span-1">Need help?</a></div>
                  </div>
                  {isTracking && <div className="mt-4 border-l-2 border-brand/30 pl-5">{(order.timeline?.length ? order.timeline : shipmentSteps.map((status) => ({ status }))).slice().reverse().map((event, index) => <div key={`${event.status}-${event.createdAt || index}`} className="relative pb-5 last:pb-0"><span className={`absolute -left-[1.72rem] top-0 h-3 w-3 rounded-full ${event.status === order.status ? 'bg-brand' : 'bg-sand-300'}`} /><p className="text-sm font-bold text-slate-950">{event.status}</p><p className="mt-0.5 text-xs text-slate-500">{event.note || (event.status === order.status ? 'Latest update' : 'Awaiting update')}{event.createdAt ? ` · ${new Date(event.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}</p></div>)}</div>}
                  {order.status === 'Delivered' && <div className="mt-4 space-y-4">
                    {(order.items || []).map((item) => {
                      const key = reviewKey(order.id, item)
                      const draft = reviewDrafts[key] || { rating: 5, title: '', comment: '', files: [] }
                      const productId = String(item.productId || item.id)

                      return (
                        <div key={key} className="rounded-2xl border border-sand-200 bg-sand-50 p-4">
                          <div className="flex gap-3">
                            {item.image ? <img src={optimizedImageUrl(item.image, 128)} alt="" width="128" height="128" loading="lazy" className="h-16 w-16 rounded-xl object-cover" /> : null}
                            <div className="min-w-0">
                              <p className="font-bold text-slate-950">{item.name}</p>
                              <p className="mt-1 text-xs font-semibold text-slate-500">{[item.selectedColor, item.selectedSize].filter(Boolean).join(' / ')}</p>
                            </div>
                          </div>
                          {reviewedProductIds.includes(productId) ? <p className="mt-4 text-sm font-semibold text-emerald-700">Review submitted for this product.</p> : <div className="mt-4 grid gap-3">
                            <div className="flex flex-wrap gap-2">
                              {[1, 2, 3, 4, 5].map((rating) => (
                                <button
                                  key={rating}
                                  type="button"
                                  onClick={() => updateReviewDraft(key, 'rating', rating)}
                                  className={`h-9 w-9 rounded-full text-sm font-black ${Number(draft.rating || 5) >= rating ? 'bg-slate-950 text-white' : 'bg-white text-slate-500'}`}
                                >
                                  {rating}
                                </button>
                              ))}
                            </div>
                            <input className="input-field" placeholder="Review title" value={draft.title || ''} onChange={(event) => updateReviewDraft(key, 'title', event.target.value)} />
                            <textarea className="input-field min-h-24" placeholder="Share your fit, fabric, and delivery experience" value={draft.comment || ''} onChange={(event) => updateReviewDraft(key, 'comment', event.target.value)} />
                            <input className="input-field" type="file" accept="image/*" multiple onChange={(event) => updateReviewDraft(key, 'files', Array.from(event.target.files || []))} />
                            <button type="button" onClick={() => submitReview(order, item)} disabled={submittingReview === key || !draft.comment} className="btn-primary w-fit disabled:cursor-not-allowed disabled:opacity-50">
                              {submittingReview === key ? 'Publishing...' : 'Publish review'}
                            </button>
                          </div>}
                        </div>
                      )
                    })}
                  </div>}
                </article>
              })}
            </div>
          )}
          {message && <p className="mt-6 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{message}</p>}
          </div>}

          {activeSection === 'addresses' && <div className="grid gap-6 xl:grid-cols-2"><div className="space-y-3">{addresses.length ? addresses.map((address) => <article key={address.id} className="border border-sand-200 bg-white p-5"><div className="flex justify-between gap-3"><div><p className="font-bold">{address.fullName}</p><p className="mt-2 text-sm leading-6 text-slate-600">{address.addressLine}, {address.city}, {address.state} {address.postalCode}<br />{address.phone}</p></div><button type="button" onClick={() => removeAddress(address.id)} className="text-sm font-bold text-red-700">Remove</button></div></article>) : <p className="text-sm text-slate-600">No saved addresses yet.</p>}</div><form onSubmit={saveAddress} className="border border-sand-200 bg-white p-5"><h3 className="font-bold">Add a new address</h3><div className="mt-4 grid gap-3 sm:grid-cols-2">{Object.entries(addressForm).map(([key, value]) => <input key={key} required value={value} onChange={(event) => setAddressForm((current) => ({ ...current, [key]: event.target.value }))} placeholder={key.replace(/([A-Z])/g, ' $1')} className={`${inputClass} ${key === 'addressLine' ? 'sm:col-span-2' : ''}`} />)}</div><button className="btn-primary mt-4">Save address</button></form></div>}

          {activeSection === 'payments' && <div className="border border-sand-200 bg-white p-6"><WalletCards className="text-brand" size={25} /><h3 className="mt-3 text-lg font-bold">Payment methods</h3><p className="mt-2 max-w-lg text-sm leading-6 text-slate-600">Your saved cards and UPI handles will appear here after Razorpay is connected. KOTTNEX never stores full card details in MongoDB.</p></div>}
          {activeSection === 'returns' && <div className="grid gap-6 xl:grid-cols-2"><div className="space-y-3">{returns.length ? returns.map((item) => <article key={item.id} className="border border-sand-200 bg-white p-5"><p className="font-bold">Order {item.orderId}</p><p className="mt-1 text-sm text-slate-600">{item.reason}</p><span className="mt-3 inline-block rounded-full bg-sand-100 px-3 py-1 text-xs font-bold">{item.status}</span></article>) : <p className="text-sm text-slate-600">No return requests yet.</p>}</div><form onSubmit={requestReturn} className="border border-sand-200 bg-white p-5"><h3 className="font-bold">Start a return</h3><input required value={returnForm.orderId} onChange={(event) => setReturnForm((current) => ({ ...current, orderId: event.target.value }))} placeholder="Order ID" className={`${inputClass} mt-4`} /><textarea required value={returnForm.reason} onChange={(event) => setReturnForm((current) => ({ ...current, reason: event.target.value }))} placeholder="Reason for return" className={`${inputClass} mt-3 min-h-28`} /><button className="btn-primary mt-4">Submit request</button></form></div>}
        </section>
      </div>
    </div>
  )
}
