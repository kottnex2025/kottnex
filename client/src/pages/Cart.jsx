import { Link, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
import { optimizedImageUrl } from '../lib/imageUrl'

export default function Cart() {
  const navigate = useNavigate()
  const cart = useCartStore((state) => state.cart)
  const updateQuantity = useCartStore((state) => state.updateQuantity)
  const removeFromCart = useCartStore((state) => state.removeFromCart)
  const total = useCartStore((state) => state.getCartTotal())
  const originalSubtotal = cart.reduce((sum, item) => sum + Number(item.originalPrice || item.price || 0) * item.quantity, 0)
  const productDiscount = Math.max(0, originalSubtotal - total)
  const shippingCharge = 0
  const gstTax = cart.reduce((sum, item) => {
    const lineTotal = Number(item.price || 0) * Number(item.quantity || 1)
    const gstRate = Number(item.price || 0) <= 1000 ? 5 : 12
    return sum + (lineTotal * gstRate / (100 + gstRate))
  }, 0)
  const codCharge = 0
  const finalTotal = total

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="panel p-10 text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Cart is empty</p>
          <h1 className="mt-4 font-display text-4xl font-bold text-slate-950">Let&apos;s add a few standout pieces.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-slate-600">
            Your cart now persists locally, so once items are added the checkout flow is ready when the user signs in.
          </p>
          <Link to="/products" className="btn-primary mt-8">
            Browse products
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
      <div className="mb-5 sm:mb-8">
        <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Bag review</p>
        <h1 className="mt-2 font-display text-2xl font-bold leading-tight text-slate-950 sm:mt-3 sm:text-4xl">Cart and checkout handoff are ready.</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-3 sm:space-y-5">
          {cart.map((item) => (
            <div key={`${item.productId || item.id}-${item.variantId || item.selectedColor || 'default'}-${item.selectedSize || item.size}`} className="panel flex gap-3 p-3 sm:gap-5 sm:p-5">
              <img src={optimizedImageUrl(item.image, 440)} alt={item.name} width="440" height="500" loading="lazy" className="h-28 w-24 shrink-0 rounded-lg object-cover sm:h-40 sm:w-44 sm:rounded-[1.5rem]" />

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 sm:text-xs sm:tracking-[0.35em]">{item.category}</p>
                    <h2 className="mt-1 line-clamp-2 text-sm font-bold leading-5 text-slate-950 sm:mt-2 sm:font-display sm:text-2xl">{item.name}</h2>
                    <p className="mt-1 text-xs text-slate-600">{item.selectedColor || 'Default'} · Size: {item.selectedSize || item.size}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId || item.id, item.selectedSize || item.size, item.variantId || item.selectedColor)}
                    aria-label={`Remove ${item.name} from cart`}
                    className="shrink-0 rounded-full border border-sand-300 p-1.5 text-slate-600 transition hover:bg-sand-50 sm:p-2"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-5 sm:gap-4">
                  <div className="inline-flex items-center gap-3 rounded-md border border-sand-300 bg-sand-50 px-2.5 py-1.5 sm:gap-4 sm:rounded-full sm:px-4 sm:py-2.5">
                    <button type="button" onClick={() => updateQuantity(item.productId || item.id, item.selectedSize || item.size, item.quantity - 1, item.variantId || item.selectedColor)} className="text-base font-semibold text-slate-800 sm:text-lg">
                      -
                    </button>
                    <span className="font-semibold text-slate-900">{item.quantity}</span>
                    <button type="button" onClick={() => updateQuantity(item.productId || item.id, item.selectedSize || item.size, item.quantity + 1, item.variantId || item.selectedColor)} className="text-base font-semibold text-slate-800 sm:text-lg">
                      +
                    </button>
                  </div>

                  <div className="text-right">
                    {Number(item.originalPrice || 0) > Number(item.price || 0) && <p className="text-xs text-slate-400 line-through">Rs. {item.originalPrice * item.quantity}</p>}
                    <p className="text-base font-black text-slate-950 sm:font-display sm:text-2xl">Rs. {item.price * item.quantity}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="panel h-fit p-5 sm:p-8">
          <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Summary</p>
          <h2 className="mt-3 font-display text-3xl font-bold text-slate-950">Order overview</h2>

          <div className="mt-6 space-y-4 text-sm text-slate-600">
            <div className="space-y-3 text-base text-slate-950">
              <div className="flex items-center justify-between"><span>Subtotal</span><b>Rs. {originalSubtotal}</b></div>
              <div className="flex items-center justify-between"><span>Discount</span><b>-Rs. {productDiscount}</b></div>
              <div className="flex items-center justify-between"><span>Shipping Charge</span><b>Rs. {shippingCharge}</b></div>
              <div className="flex items-center justify-between"><span>GST/Tax (included)</span><b>Rs. {gstTax.toFixed(2)}</b></div>
              <div className="flex items-center justify-between"><span>COD Charge</span><b>Rs. {codCharge}</b></div>
              <div className="flex items-center justify-between border-t border-sand-200 pt-4 font-display text-2xl font-black">
                <span>Grand Total</span>
                <span>Rs. {finalTotal + shippingCharge + codCharge}</span>
              </div>
            </div>
          </div>

          <button type="button" onClick={() => navigate('/checkout')} className="btn-primary mt-8 w-full">
            Proceed to checkout
          </button>
        </aside>
      </div>
    </div>
  )
}
