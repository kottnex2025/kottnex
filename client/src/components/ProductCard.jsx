import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, ShoppingBag, Star } from 'lucide-react'
import { useCartStore } from '../store/cartStore'
import { useWishlistStore } from '../store/wishlistStore'
import { optimizedImageUrl } from '../lib/imageUrl'

export default function ProductCard({ product, eager = false }) {
  const [added, setAdded] = useState(false)
  const navigate = useNavigate()
  const addToCart = useCartStore((state) => state.addToCart)
  const toggleWishlist = useWishlistStore((state) => state.toggleWishlist)
  const isWishlisted = useWishlistStore((state) => state.isWishlisted(product.id))
  const detailId = product.productId || product.id
  const detailPath = product.listingVariantId
    ? `/products/${detailId}?variant=${encodeURIComponent(product.listingVariantId)}`
    : `/products/${detailId}`
  const mrp = Number(product.originalPrice || product.oldPrice || 0)
  const price = Number(product.price || 0)
  const hasDiscount = mrp > price
  const discount = hasDiscount ? Math.round(((mrp - price) / mrp) * 100) : 0
  const hasReviews = Number(product.reviewCount || 0) > 0 && Number(product.rating || 0) > 0
  const variants = Array.isArray(product.variants) ? product.variants : []
  const firstAvailableVariant = variants.find((variant) => (variant.sizes || []).some((size) => Number(size.stock || 0) > 0)) || variants[0]
  const firstAvailableSize = firstAvailableVariant?.sizes?.find((size) => Number(size.stock || 0) > 0)
  const calculatedStock = variants.length
    ? variants.reduce((total, variant) => total + (variant.sizes || []).reduce((sum, size) => sum + Number(size.stock || 0), 0), 0)
    : Number(product.stock ?? 0)
  const inStock = calculatedStock > 0

  function handleAddToCart() {
    if (!inStock) return

    addToCart({
      ...product,
      productId: product.productId || product.id,
      variantId: firstAvailableVariant?._id || firstAvailableVariant?.id || firstAvailableVariant?.sku || firstAvailableVariant?.color,
      selectedColor: firstAvailableVariant?.color || product.selectedColor || product.colors?.[0],
      selectedSize: firstAvailableSize?.size || product.selectedSize || product.sizes?.[0] || 'Default',
      size: firstAvailableSize?.size || product.size || product.sizes?.[0] || 'Default',
      sku: firstAvailableSize?.sku || product.sku || '',
      quantity: 1,
    })
    setAdded(true)
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-sand-200 bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_48px_rgba(15,23,42,0.14)]">
      <div className="relative aspect-[6/6.5] overflow-hidden bg-sand-100">
        <Link to={detailPath} className="block h-full" aria-label={`View ${product.name}`}>
          {product.image ? <img src={optimizedImageUrl(product.image, 640)} srcSet={`${optimizedImageUrl(product.image, 320)} 320w, ${optimizedImageUrl(product.image, 480)} 480w, ${optimizedImageUrl(product.image, 640)} 640w`} sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 20vw" alt={product.name} width="640" height="693" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} /> : <div className="flex h-full items-center justify-center text-sm font-bold text-slate-500">No image</div>}
        </Link>
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] ${inStock ? 'bg-white text-slate-950' : 'bg-slate-950 text-white'}`}>{inStock ? (product.isNewArrival ? 'New' : product.category) : 'Sold out'}</span>
        <button type="button" aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`} onClick={() => toggleWishlist(product)} className={`absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full transition ${isWishlisted ? 'bg-slate-950 text-white' : 'bg-white/90 text-slate-900 hover:text-brand'}`}>
          <Heart size={15} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>
      </div>
      <Link to={detailPath} className="block p-4 pb-3">
        <h3 className="line-clamp-1 text-base font-extrabold text-slate-950">{product.name}</h3>
        <p className="mt-1 text-xs font-semibold text-slate-500">{product.gender} Collection</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-base font-extrabold text-slate-950">Rs. {price.toLocaleString('en-IN')}</p>
          {hasDiscount && <p className="text-xs font-semibold text-slate-600 line-through">MRP Rs. {mrp.toLocaleString('en-IN')}</p>}
          {hasDiscount && <span className="text-xs font-extrabold text-emerald-700">{discount}% OFF</span>}
        </div>
      </Link>
      {hasReviews && <Link to={`${detailPath}#reviews`} aria-label={`Read reviews for ${product.name}`} className="mx-4 mb-3 flex w-fit items-center gap-1 text-xs font-bold text-amber-700 hover:underline"><Star size={13} fill="currentColor" /><span>{Number(product.rating).toFixed(1)}</span><span className="text-slate-600">({product.reviewCount})</span></Link>}
      <div className="mt-auto px-4 pb-4">
        {inStock ? (
          <button type="button" onClick={added ? () => navigate('/cart') : handleAddToCart} className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-extrabold transition ${added ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-slate-950 text-white hover:bg-brand'}`}>
            <ShoppingBag size={16} />
            {added ? 'Go to cart' : 'Add to cart'}
          </button>
        ) : (
          <div className="rounded-md border border-sand-300 bg-sand-50 px-4 py-3 text-center text-sm font-extrabold text-slate-500">
            Currently out of stock
          </div>
        )}
      </div>
    </article>
  )
}
