import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Heart, Info, Minus, Plus, Ruler, ShoppingBag, Star, Tag, Truck } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Seo from '../components/Seo'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import SizeGuideModal from '../components/SizeGuideModal'
import { useCartStore } from '../store/cartStore'
import { useWishlistStore } from '../store/wishlistStore'
import { optimizedImageUrl } from '../lib/imageUrl'

export default function ProductDetail() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const addToCart = useCartStore((state) => state.addToCart)
  const toggleWishlist = useWishlistStore((state) => state.toggleWishlist)
  const isWishlisted = useWishlistStore((state) => state.isWishlisted(id))
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeSize, setActiveSize] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [activeVariantIndex, setActiveVariantIndex] = useState(0)
  const [reviews, setReviews] = useState([])
  const [coupons, setCoupons] = useState([])
  const [showCouponInfo, setShowCouponInfo] = useState(false)
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false)
  const [isImageZoomOpen, setIsImageZoomOpen] = useState(false)
  const mobileGalleryRef = useRef(null)
  const zoomTouchStartX = useRef(null)
  const requestedVariantId = searchParams.get('variant')

  function getColorSwatch(color, colorCode) {
    if (colorCode && colorCode !== '#000000') return colorCode
    const normalized = String(color || '').toLowerCase()
    if (normalized.includes('steel blue')) return '#4f6685'
    if (normalized.includes('navy')) return '#1f2f55'
    if (normalized.includes('blue')) return '#2f5f9f'
    if (normalized.includes('black')) return '#111111'
    if (normalized.includes('white')) return '#ffffff'
    if (normalized.includes('grey') || normalized.includes('gray')) return '#7a7f87'
    if (normalized.includes('green')) return '#2f6f4e'
    if (normalized.includes('red')) return '#a83232'
    if (normalized.includes('brown')) return '#7a4a2a'
    return colorCode || '#111827'
  }

  function getDefaultSize(variant, fallbackSizes = []) {
    const stockedSize = variant?.sizes?.find((item) => Number(item.stock || 0) > 0)
    return stockedSize?.size || variant?.sizes?.[0]?.size || fallbackSizes[0] || ''
  }

  useEffect(() => {
    let active = true
    setLoading(true)

    async function loadProduct() {
      try {
        const { data } = await api.get(`/products/${id}`)
        if (active) {
          setProduct(data)
        }
      } catch {
        if (active) {
          setProduct(null)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadProduct()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    api.get('/settings')
      .then(({ data }) => setCoupons(data?.coupons || []))
      .catch(() => setCoupons([]))
  }, [])

  useEffect(() => {
    let active = true

    api.get(`/reviews/product/${id}`)
      .then(({ data }) => {
        if (active) setReviews(data)
      })
      .catch(() => {
        if (active) setReviews([])
      })

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    const requestedVariantIndex = requestedVariantId
      ? (product?.variants || []).findIndex((variant) => String(variant._id || variant.id || variant.sku || variant.color) === requestedVariantId)
      : -1
    const nextVariantIndex = requestedVariantIndex >= 0 ? requestedVariantIndex : 0
    const nextVariant = product?.variants?.[nextVariantIndex] || product?.variants?.[0]
    setActiveSize(getDefaultSize(nextVariant, product?.sizes || []))
    setActiveImage(0)
    setQuantity(1)
    setActiveVariantIndex(nextVariantIndex)
  }, [product, requestedVariantId])

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="panel p-10 text-center">
          <h1 className="font-display text-3xl font-bold text-slate-950">Loading product...</h1>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="panel p-10 text-center">
          <h1 className="font-display text-3xl font-bold text-slate-950">Product not found</h1>
          <button type="button" onClick={() => navigate('/products')} className="btn-primary mt-6">
            Back to catalogue
          </button>
        </div>
      </div>
    )
  }

  const productName = product.title || product.name
  const variants = product.variants?.length
    ? product.variants
    : [{ id: 'default', color: product.colors?.[0] || 'Default', colorCode: '#111827', images: product.images || [product.image].filter(Boolean), price: product.price, originalPrice: product.originalPrice || product.oldPrice || 0, sizes: (product.sizes || []).map((size) => ({ size, stock: product.stock || 10 })) }]
  const activeVariant = variants[activeVariantIndex] || variants[0]
  const productImages = activeVariant.images?.length ? activeVariant.images : product.images?.length ? product.images : [product.image].filter(Boolean)
  const selectedSizeItem = activeVariant.sizes?.find((item) => item.size === activeSize)
  const selectedSizeStock = selectedSizeItem?.stock ?? 10
  const variantStock = activeVariant.sizes?.reduce((total, item) => total + Number(item.stock || 0), 0) ?? product.stock ?? 0
  const originalPrice = activeVariant.originalPrice || 0
  const price = activeVariant.price || product.price || 0
  const discount = originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0
  const applicableCoupon = !product.excludeFromDiscounts && product.couponEligible !== false
    ? coupons.find((coupon) => coupon.isActive && coupon.code)
    : null
  const couponDiscount = applicableCoupon
    ? applicableCoupon.type === 'Flat'
      ? Math.min(price, Number(applicableCoupon.value || 0))
      : Math.round((price * Number(applicableCoupon.value || 0)) / 100)
    : 0
  const couponPercent = price > 0 ? Math.round((couponDiscount / price) * 100) : 0
  const lowPrice = Math.max(1, price - couponDiscount)
  const maxQuantity = Math.min(selectedSizeStock || 10, 10)
  const reviewAverage = reviews.length
    ? (reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length).toFixed(1)
    : null
  const relatedColorProducts = variants.map((variant, index) => ({
    ...product,
    id: `${product.id || product._id}--${variant._id || variant.id || variant.sku || variant.color || index}`,
    productId: product.id || product._id,
    listingVariantId: String(variant._id || variant.id || variant.sku || variant.color || index),
    image: variant.images?.[0] || product.image,
    images: variant.images?.length ? variant.images : product.images,
    price: Number(variant.price ?? product.price ?? 0),
    originalPrice: Number(variant.originalPrice ?? product.originalPrice ?? product.oldPrice ?? 0),
    oldPrice: Number(variant.originalPrice ?? product.originalPrice ?? product.oldPrice ?? 0),
    stock: (variant.sizes || []).reduce((total, size) => total + Number(size.stock || 0), 0),
    selectedColor: variant.color,
    colors: variant.color ? [variant.color] : product.colors,
    variants: [variant],
  }))

  function handleZoomTouchEnd(event) {
    if (zoomTouchStartX.current === null) return
    const distance = event.changedTouches[0].clientX - zoomTouchStartX.current
    zoomTouchStartX.current = null
    if (Math.abs(distance) < 40 || productImages.length < 2) return
    setActiveImage((current) => (current + (distance < 0 ? 1 : -1) + productImages.length) % productImages.length)
  }

  function selectImage(index) {
    setActiveImage(index)
    const gallery = mobileGalleryRef.current
    if (gallery) gallery.scrollTo({ left: gallery.clientWidth * index, behavior: 'smooth' })
  }

  function handleMobileGalleryScroll(event) {
    const gallery = event.currentTarget
    const index = Math.round(gallery.scrollLeft / gallery.clientWidth)
    if (index !== activeImage) setActiveImage(index)
  }

  return (
    <div className="mx-auto max-w-[82rem] px-4 py-8 sm:px-6 lg:px-8">
      <Seo
        title={`${productName} | KOTTNEX`}
        description={product.description}
        keywords={`KOTTNEX ${productName}, ${product.gender?.toLowerCase()} fashion, ${product.category?.toLowerCase()}, premium apparel`}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: productName,
          description: product.description,
          image: productImages,
          category: product.category,
          brand: {
            '@type': 'Brand',
            name: 'KOTTNEX',
          },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: product.price,
            availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(24rem,0.98fr)]">
        <div className="grid gap-4 sm:grid-cols-[5.75rem_minmax(0,1fr)] lg:sticky lg:top-24 lg:self-start">
          <div className="order-2 flex gap-3 overflow-x-auto pb-1 sm:order-1 sm:max-h-[37rem] sm:flex-col sm:overflow-y-auto sm:overflow-x-hidden sm:pb-0">
            {productImages.map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                onClick={() => selectImage(index)}
                className={`h-24 w-20 flex-none overflow-hidden rounded-xl border bg-white p-1 transition sm:h-[7.35rem] sm:w-full ${
                  activeImage === index ? 'border-slate-950 ring-1 ring-slate-950' : 'border-sand-200 hover:border-slate-400'
                }`}
              >
                <img src={optimizedImageUrl(image, 240)} alt="" width="240" height="300" loading="lazy" className="h-full w-full rounded-lg object-cover" />
              </button>
            ))}
          </div>

          <div className="order-1 overflow-hidden rounded-[1.25rem] bg-white sm:order-2">
            <div
              ref={mobileGalleryRef}
              onScroll={handleMobileGalleryScroll}
              className="flex aspect-[4/5] w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] sm:hidden"
              aria-label="Product image gallery. Swipe left or right to see more images."
            >
              {productImages.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => setIsImageZoomOpen(true)}
                  className="h-full w-full flex-none snap-center bg-sand-50"
                  aria-label={`Enlarge ${productName} image ${index + 1}`}
                >
                  <img src={optimizedImageUrl(image, 900)} alt={`${productName} ${index + 1}`} width="900" height="1125" loading={index === 0 ? 'eager' : 'lazy'} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            {productImages.length > 1 && <p className="mt-2 text-center text-xs font-semibold text-slate-500 sm:hidden">Swipe to view more photos · {activeImage + 1} / {productImages.length}</p>}
            <div className="relative hidden aspect-[4/5] max-h-[42rem] w-full overflow-hidden rounded-[1.25rem] bg-sand-50 sm:block">
              <button type="button" onClick={() => setIsImageZoomOpen(true)} className="h-full w-full cursor-zoom-in" aria-label={`Enlarge ${productName} image`}>
                <img src={optimizedImageUrl(productImages[activeImage], 1200)} alt={productName} width="1200" height="1500" fetchPriority="high" className="h-full w-full object-cover" />
              </button>
              <span className="absolute left-5 top-5 rounded bg-white px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-900 shadow-soft">
                {product.category || 'Premium fit'}
              </span>
              {productImages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveImage((value) => (value + 1) % productImages.length)}
                  className="absolute right-4 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-sand-200 bg-white text-slate-900 shadow-soft"
                  aria-label="Next product image"
                >
                  <ChevronRight size={22} />
                </button>
              )}
            </div>
      {isImageZoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label="Enlarged product image" onClick={() => setIsImageZoomOpen(false)}>
          <button type="button" className="absolute right-5 top-5 rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-900" onClick={() => setIsImageZoomOpen(false)}>Close</button>
          <img src={optimizedImageUrl(productImages[activeImage], 1600)} alt={productName} width="1600" height="2000" className="max-h-full max-w-full touch-pan-y rounded-lg object-contain" onClick={(event) => event.stopPropagation()} onTouchStart={(event) => { zoomTouchStartX.current = event.touches[0].clientX }} onTouchEnd={handleZoomTouchEnd} onTouchCancel={() => { zoomTouchStartX.current = null }} />
        </div>
      )}
    </div>
        </div>

        <div className="pt-1">
          <div className="border-b border-sand-200 pb-5">
            <div>
              <p className="font-display text-2xl font-black uppercase tracking-[0.12em] text-slate-950">KOTTNEX</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.28em] text-slate-400">{product.gender} collection</p>
            </div>

            <h1 className="mt-4 max-w-2xl text-[1.32rem] font-semibold leading-8 text-slate-500">{productName}</h1>
            {reviewAverage ? (
              <a href="#reviews" className="mt-3 inline-flex items-center gap-2 rounded-full border border-sand-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 transition hover:border-brand hover:text-brand" aria-label="Read product reviews">
                <Star size={15} className="fill-brand text-brand" />
                {reviewAverage}
                <span className="font-semibold text-slate-500">({reviews.length} reviews)</span>
              </a>
            ) : (
              <a href="#reviews" className="mt-3 inline-flex rounded-full border border-sand-200 bg-white px-3 py-2 text-sm font-bold text-slate-500 transition hover:border-brand hover:text-brand">
                No reviews
              </a>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-black text-slate-950">Rs. {price}</span>
              {originalPrice > 0 && <span className="text-sm font-semibold text-slate-500"><span className="mr-1">MRP (inclusive of all taxes):</span><span className="font-bold text-slate-400 line-through">Rs. {originalPrice}</span></span>}
              {discount > 0 && <span className="text-lg font-black text-green-700">{discount}% OFF</span>}
              {!originalPrice && <span className="text-sm font-medium text-slate-500">Inclusive of all taxes</span>}
            </div>
            {variantStock <= 0 ? (
              <p className="mt-2 text-sm font-semibold text-red-600">{activeVariant.color} is sold out</p>
            ) : variantStock < 10 ? (
              <p className="mt-2 text-sm font-semibold text-amber-700">Low stock</p>
            ) : null}

            {applicableCoupon && couponDiscount > 0 && <div className="relative mt-4 inline-flex items-center gap-2 rounded bg-purple-50 px-3 py-2 text-sm font-bold text-purple-700">
              Get it for as low as Rs. {lowPrice}
              <button type="button" onClick={() => setShowCouponInfo((value) => !value)} aria-label="Coupon details" className="inline-flex p-0 text-current"><Info size={15} /></button>
              {showCouponInfo && <div className="absolute left-0 top-full z-10 mt-2 w-64 rounded-xl border border-purple-100 bg-white p-3 text-xs leading-5 text-slate-700 shadow-lg"><b className="text-slate-950">{applicableCoupon.code}</b>: {couponPercent}% off (Rs. {couponDiscount}). {Number(applicableCoupon.minimumOrder || 0) > 0 && <span>Min. order: Rs. {applicableCoupon.minimumOrder}.</span>}</div>}
            </div>}
            <span className="mt-4 inline-flex rounded-lg border border-sand-200 bg-white px-3 py-2 text-xs font-bold text-slate-500">Premium Dense Fabric</span>
          </div>

          <div className="border-b border-sand-200 py-7">
            <div className="mb-7">
              <p className="text-xl font-bold text-slate-950">Select Color</p>
              <div className="mt-4 flex flex-wrap gap-3">
                {variants.map((variant, index) => (
                  <button
                    key={variant.id || variant._id || `${variant.color}-${index}`}
                    type="button"
                    onClick={() => {
                      setActiveVariantIndex(index)
                      setActiveImage(0)
                      setActiveSize(getDefaultSize(variant))
                      setQuantity(1)
                    }}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${activeVariantIndex === index ? 'border-slate-950 bg-slate-950 text-white' : 'border-sand-200 bg-white text-slate-700'}`}
                  >
                    <span className="h-4 w-4 rounded-full border border-slate-200" style={{ backgroundColor: getColorSwatch(variant.color, variant.colorCode) }} />
                    {variant.color}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <p className="text-xl font-bold text-slate-950">Select Size</p>
              <button type="button" onClick={() => setSizeGuideOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                Size guide
                <Ruler size={16} />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap gap-4">
              {(activeVariant.sizes?.length ? activeVariant.sizes : [{ size: 'S', stock: 10 }, { size: 'M', stock: 10 }, { size: 'L', stock: 10 }, { size: 'XL', stock: 10 }]).map((sizeItem) => (
                <button
                  key={sizeItem.size}
                  type="button"
                  onClick={() => {
                    setActiveSize(sizeItem.size)
                    setQuantity(1)
                  }}
                  disabled={Number(sizeItem.stock || 0) <= 0}
                  className={`h-12 min-w-16 rounded-lg border px-4 text-base font-semibold transition ${
                    activeSize === sizeItem.size ? 'border-slate-950 bg-slate-950 text-white' : 'border-sand-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {sizeItem.size}
                </button>
              ))}
            </div>
            {activeSize && (
              <p className="mt-3 text-sm font-semibold text-slate-600">
                {selectedSizeStock <= 0 ? `${activeVariant.color} / ${activeSize} is out of stock` : selectedSizeStock < 10 ? 'Low stock' : 'In stock'}
              </p>
            )}

            <div className="mt-7 flex items-center justify-between gap-4 rounded-lg border border-sand-200 bg-white p-3">
              <div>
                <p className="text-sm font-bold text-slate-950">Quantity</p>
                <p className="text-xs text-slate-500">Select pieces</p>
              </div>
              <div className="inline-flex h-12 items-center overflow-hidden rounded-lg border border-sand-200 bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  className="inline-flex h-full w-12 items-center justify-center text-slate-800 disabled:opacity-40"
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  <Minus size={17} />
                </button>
                <input
                  type="number"
                  min="1"
                  max={maxQuantity}
                  value={quantity}
                  onChange={(event) => {
                    const nextQuantity = Number(event.target.value) || 1
                    setQuantity(Math.min(maxQuantity, Math.max(1, nextQuantity)))
                  }}
                  className="h-full w-16 border-x border-sand-200 text-center text-base font-black text-slate-950 outline-none"
                  aria-label="Quantity"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                  className="inline-flex h-full w-12 items-center justify-center text-slate-800 disabled:opacity-40"
                  disabled={quantity >= maxQuantity}
                  aria-label="Increase quantity"
                >
                  <Plus size={17} />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-[1fr_5rem] gap-4">
              <button
                type="button"
                onClick={() =>
                  addToCart({
                    productId: product._id || product.id,
                    variantId: activeVariant._id || activeVariant.id || activeVariant.sku,
                    id: product._id || product.id,
                    name: productName,
                    image: productImages[0],
                    category: product.category,
                    selectedColor: activeVariant.color,
                    selectedSize: activeSize,
                    size: activeSize,
                    quantity,
                    price,
                    originalPrice,
                    sku: selectedSizeItem?.sku || '',
                  })
                }
                disabled={!activeSize || selectedSizeStock <= 0}
                className="inline-flex h-[4.4rem] items-center justify-center gap-3 rounded-lg bg-[#ffd84d] px-6 text-base font-black uppercase tracking-wide text-slate-950 transition hover:bg-[#f4ca35] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingBag size={20} />
                Add to Bag
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                className={`inline-flex h-[4.4rem] items-center justify-center rounded-lg border text-slate-500 transition ${
                  isWishlisted ? 'border-slate-950 bg-slate-950 text-white' : 'border-sand-200 bg-white hover:border-slate-400'
                }`}
                aria-label="Toggle wishlist"
              >
                <Heart size={28} fill={isWishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <div className="space-y-5 py-7">
            <div>
              <p className="text-xl font-bold text-slate-950">Product Details</p>
              <p className="mt-3 text-sm leading-7 text-slate-600">{product.description}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-sand-200 bg-white p-4">
                <Truck className="text-brand" size={18} />
                <p className="mt-3 text-sm font-bold text-slate-950">Fast shipping</p>
                <p className="mt-1 text-xs leading-6 text-slate-500">Free delivery on selected prepaid orders.</p>
              </div>
              <div className="rounded-lg border border-sand-200 bg-white p-4">
                <Tag className="text-brand" size={18} />
                <p className="mt-3 text-sm font-bold text-slate-950">Best offers</p>
                <p className="mt-1 text-xs leading-6 text-slate-500">Fresh drops, clean fits, and limited stock pricing.</p>
              </div>
            </div>
            <section className="rounded-xl border border-sand-200 bg-white p-5" aria-labelledby="product-disclosures">
              <h2 id="product-disclosures" className="text-lg font-black text-slate-950">Product Information</h2>
              <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                <div><dt className="font-bold text-slate-950">Product name</dt><dd className="mt-1 text-slate-600">{productName}</dd></div>
                {product.fabric && <div><dt className="font-bold text-slate-950">Fabric</dt><dd className="mt-1 text-slate-600">{product.fabric}</dd></div>}
                {product.fit && <div><dt className="font-bold text-slate-950">Fit</dt><dd className="mt-1 text-slate-600">{product.fit}</dd></div>}
                {product.specifications?.pattern && <div><dt className="font-bold text-slate-950">Pattern</dt><dd className="mt-1 text-slate-600">{product.specifications.pattern}</dd></div>}
                {product.sizes?.length > 0 && <div><dt className="font-bold text-slate-950">Sizes</dt><dd className="mt-1 text-slate-600">{product.sizes.join(', ')}</dd></div>}
                {product.washCare && <div><dt className="font-bold text-slate-950">Care instructions</dt><dd className="mt-1 text-slate-600">{product.washCare}</dd></div>}
                {product.shippingInfo?.estimatedDeliveryDays > 0 && <div><dt className="font-bold text-slate-950">Delivery</dt><dd className="mt-1 text-slate-600">Estimated delivery in {product.shippingInfo.estimatedDeliveryDays} day{product.shippingInfo.estimatedDeliveryDays === 1 ? '' : 's'}{product.shippingInfo.freeShipping ? ' · Free shipping' : ''}</dd></div>}
                <div><dt className="font-bold text-slate-950">Returns</dt><dd className="mt-1 text-slate-600">{product.returnPolicy?.returnAvailable ? `${product.returnPolicy.returnWindowDays || 10}-day return available` : 'Returns are not available for this product'}</dd></div>
                <div><dt className="font-bold text-slate-950">Country of origin</dt><dd className="mt-1 text-slate-600">{product.specifications?.countryOfOrigin || 'India'}</dd></div>
                <div><dt className="font-bold text-slate-950">Manufacturer</dt><dd className="mt-1 text-slate-600">{product.manufacturer || 'KOTTNEX Apparels Private Limited'}</dd></div>
                <div className="sm:col-span-2"><dt className="font-bold text-slate-950">Customer care</dt><dd className="mt-1 text-slate-600"><a className="font-semibold text-brand hover:underline" href="mailto:kottnexapparelspvt.ltd@gmail.com">kottnexapparelspvt.ltd@gmail.com</a> · <a className="font-semibold text-brand hover:underline" href="tel:+916291503732">+91 62915 03732</a></dd></div>
              </dl>
            </section>
          </div>
        </div>
      {relatedColorProducts.length > 1 && (
        <section className="mt-12 border-t border-sand-200 pt-10">
          <p className="text-xs font-black uppercase tracking-[0.32em] text-slate-500">More colours</p>
          <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">More colours in {productName}</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {relatedColorProducts.map((relatedProduct) => <ProductCard key={relatedProduct.id} product={relatedProduct} />)}
          </div>
        </section>
      )}
      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />
      </div>
      <section id="reviews" className="mt-12 scroll-mt-24 border-t border-sand-200 pt-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.32em] text-slate-500">Reviews</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Customer photos and ratings</h2>
          </div>
          {reviewAverage ? (
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-sm font-bold text-white">
              <Star size={15} className="fill-brand text-brand" />
              {reviewAverage}
            </div>
          ) : (
            <div className="inline-flex w-fit rounded-full bg-sand-50 px-4 py-2 text-sm font-bold text-slate-500">No reviews</div>
          )}
        </div>

        {reviews.length === 0 ? (
          <p className="mt-6 rounded-lg bg-sand-50 px-5 py-4 text-sm font-semibold text-slate-600">No reviews yet. Verified buyers can add one from their account page.</p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article key={review.id} className="rounded-lg border border-sand-200 bg-white p-5 shadow-soft">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-bold text-slate-950">{review.customerName}</p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">{review.verifiedPurchase ? 'Verified purchase' : 'Customer review'}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-full bg-sand-50 px-3 py-1 text-sm font-black text-slate-950">
                    <Star size={14} className="fill-brand text-brand" />
                    {review.rating}
                  </div>
                </div>
                {review.title && <h3 className="mt-4 text-base font-black text-slate-950">{review.title}</h3>}
                <p className="mt-2 text-sm leading-6 text-slate-600">{review.comment}</p>
                {review.images?.length ? (
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {review.images.slice(0, 3).map((image) => (
                      <img key={image.url} src={optimizedImageUrl(image.url, 320)} alt="" width="320" height="320" loading="lazy" className="aspect-square rounded-lg object-cover" />
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
