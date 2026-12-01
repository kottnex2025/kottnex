import { Heart, ShoppingBag, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import Seo from '../components/Seo'
import { useCartStore } from '../store/cartStore'
import { useWishlistStore } from '../store/wishlistStore'
import { optimizedImageUrl } from '../lib/imageUrl'

export default function Wishlist() {
  const items = useWishlistStore((state) => state.items)
  const toggleWishlist = useWishlistStore((state) => state.toggleWishlist)
  const addToCart = useCartStore((state) => state.addToCart)

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Seo
        title="Wishlist | KOTTNEX"
        description="Review your saved KOTTNEX favorites and move premium men and women fashion pieces directly to cart."
        keywords="KOTTNEX wishlist, saved fashion products, men clothing wishlist, women clothing wishlist"
      />

      <div className="panel bg-[linear-gradient(135deg,_rgba(255,245,235,1),_rgba(255,255,255,0.95))] p-8 sm:p-10">
        <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Saved collection</p>
        <h1 className="mt-4 font-display text-4xl font-bold text-slate-950 sm:text-5xl">Your wishlist, curated for faster decisions.</h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-slate-600">
          Save standout pieces, compare styles later, and move favorites into your cart whenever you are ready.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="panel mt-8 p-10 text-center">
          <Heart className="mx-auto text-brand" size={28} />
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-950">Wishlist is empty</h2>
          <p className="mt-3 text-sm leading-7 text-slate-600">Browse the latest men and women collections and save pieces you want to revisit.</p>
          <Link to="/products" className="btn-primary mt-6">
            Explore products
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {items.map((product) => (
            <div key={product.id} className="panel overflow-hidden">
              <div className="grid gap-5 p-5 sm:grid-cols-[180px_1fr] sm:p-6">
                <Link to={`/products/${product.id}`} className="overflow-hidden rounded-[1.5rem] bg-sand-100">
                  <img src={optimizedImageUrl(product.image, 480)} alt={product.name} width="480" height="600" loading="lazy" className="h-48 w-full object-cover sm:h-full" />
                </Link>

                <div className="flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-sand-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.3em] text-slate-700">
                        {product.gender}
                      </span>
                      <span className="text-xs uppercase tracking-[0.3em] text-slate-500">{product.category}</span>
                    </div>
                    <Link to={`/products/${product.id}`} className="mt-3 block font-display text-2xl font-bold text-slate-950">
                      {product.name}
                    </Link>
                    <p className="mt-3 text-sm leading-7 text-slate-600">{product.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="font-display text-3xl font-bold text-slate-950">Rs. {product.price}</p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => addToCart({ ...product, quantity: 1, size: product.sizes?.[0] || 'Default' })}
                        className="btn-primary gap-2 px-5 py-2.5"
                      >
                        <ShoppingBag size={16} />
                        Add to cart
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product)}
                        className="inline-flex items-center gap-2 rounded-full border border-sand-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-sand-50"
                      >
                        <Trash2 size={16} />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
