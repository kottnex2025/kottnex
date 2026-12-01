import { Link, Navigate, useLocation } from 'react-router-dom'
import { CheckCircle, Mail, MessageCircle, PackageCheck } from 'lucide-react'

function formatAddress(address = {}) {
  return [
    address.address || address.addressLine,
    address.city,
    address.state,
    address.pinCode || address.postalCode,
  ].filter(Boolean).join(', ')
}

export default function OrderConfirmation() {
  const { state } = useLocation()
  const order = state?.order

  if (!order) {
    return <Navigate to="/account" replace />
  }

  const address = formatAddress(order.shippingAddress)
  const message = `KOTTNEX order ${order.id} confirmed. Total: Rs. ${order.total}. Status: ${order.status}.`
  const mailHref = `mailto:?subject=${encodeURIComponent(`KOTTNEX order ${order.id}`)}&body=${encodeURIComponent(`${message}\n\nShip to: ${address}`)}`
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(message)}`

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <section className="panel p-8 sm:p-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle size={28} />
            </div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.35em] text-slate-500">Order confirmed</p>
            <h1 className="mt-3 font-display text-4xl font-bold text-slate-950">Thank you for your purchase.</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">We have received your order and will keep it ready for dispatch.</p>
          </div>
          <div className="rounded-2xl border border-sand-200 bg-white px-5 py-4 text-sm font-semibold text-slate-700">
            {order.id}
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-sand-50 p-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">Total</p>
            <p className="mt-2 text-xl font-bold text-slate-950">Rs. {order.total}</p>
          </div>
          <div className="rounded-2xl bg-sand-50 p-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">Payment</p>
            <p className="mt-2 text-xl font-bold text-slate-950">{order.paymentMethod}</p>
          </div>
          <div className="rounded-2xl bg-sand-50 p-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">Status</p>
            <p className="mt-2 text-xl font-bold text-slate-950">{order.status}</p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-sand-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <PackageCheck size={20} className="text-brand" />
            <p className="font-bold text-slate-950">Delivery address</p>
          </div>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            {order.shippingAddress?.fullName}, {address}
          </p>
          <p className="text-sm text-slate-600">{order.shippingAddress?.phone}</p>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/account" className="btn-primary">View order history</Link>
          <a href={mailHref} className="btn-secondary inline-flex gap-2"><Mail size={17} /> Email details</a>
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="btn-secondary inline-flex gap-2"><MessageCircle size={17} /> WhatsApp</a>
        </div>
      </section>
    </div>
  )
}
