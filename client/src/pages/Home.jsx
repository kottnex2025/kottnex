import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Gem, Heart, PackageCheck, RotateCcw, ShoppingCart, Star } from 'lucide-react'
import HeroSection from '../components/HeroSection'
import ProductCard from '../components/ProductCard'
import Seo from '../components/Seo'
import ShowcaseCarousel from '../components/ShowcaseCarousel'
import ReviewCarousel from '../components/ReviewCarousel'
import { useProducts } from '../hooks/useProducts'
import { getWithRetry } from '../lib/api'
import { useCartStore } from '../store/cartStore'
import { useWishlistStore } from '../store/wishlistStore'
import { optimizedImageUrl } from '../lib/imageUrl'

const shopCategories = [
  {
    title: 'Jeans',
    href: '/products?category=Jeans',
    image: 'https://res.cloudinary.com/dkmi36fh6/image/upload/v1781074475/ecommerce/products/storefront/hero-slide-1/hero-0-0/biejqcrpk5tjoimhnusa.jpg',
  },
  {
    title: 'Shirts',
    href: '/products?category=Shirts',
    image: 'https://res.cloudinary.com/dkmi36fh6/image/upload/v1781076333/ecommerce/products/storefront/hero-slide-1/hero-0-1/vzqy72x3njh6kw15dmhz.jpg',
  },
  {
    title: 'Trousers',
    href: '/products?category=Trousers',
    image: '',
  },
  {
    title: 'Shoes',
    href: '/products?category=Shoes',
    image: '',
  },
]

const promoPanels = [
  {
    title: 'New Season New You',
    eyebrow: "Summer Collection '26",
    description: 'Up to 40% Off',
    href: '/products',
    cta: 'Shop Collection',
    image: '',
  },
  {
    title: 'Premium Quality Crafted For You',
    description: 'Made with refined fabrics for all-day comfort, sharp fits, and everyday confidence.',
    href: '/products?category=Shirts',
    cta: 'Learn more',
    image: '',
  },
]

const trustHighlights = [
  {
    title: 'Premium Fabric',
    description: 'Long-lasting comfort',
    icon: PackageCheck,
  },
  {
    title: 'Easy Returns',
    description: 'Hassle-free process',
    icon: RotateCcw,
  },
  {
    title: 'Trusted by ---',
    description: 'Happy customers',
    icon: Star,
  },
  {
    title: 'Designed in India',
    description: 'Loved worldwide',
    icon: Gem,
  },
]

const socialGallery = []

function productVariantsForListing(product) {
  const variants = Array.isArray(product.variants) ? product.variants.filter((variant) => variant?.isActive !== false) : []
  if (!variants.length) return [product]

  return variants.map((variant, index) => {
    const variantId = variant._id || variant.id || variant.sku || variant.color || String(index)
    return {
      ...product,
      id: `${product.id}--${variantId}`,
      productId: product.id,
      listingVariantId: String(variantId),
      image: variant.images?.[0] || product.image,
      images: variant.images?.length ? variant.images : product.images,
      price: Number(variant.price ?? product.price ?? 0),
      originalPrice: Number(variant.originalPrice ?? product.originalPrice ?? product.oldPrice ?? 0),
      oldPrice: Number(variant.originalPrice ?? product.originalPrice ?? product.oldPrice ?? 0),
      stock: (variant.sizes || []).reduce((sum, size) => sum + Number(size.stock || 0), 0),
      selectedColor: variant.color,
      colors: variant.color ? [variant.color] : product.colors,
      variants: [variant],
    }
  })
}

export default function Home() {
  const [loadBelowFold, setLoadBelowFold] = useState(false)
  const { products, loading: productsLoading } = useProducts(loadBelowFold)
  const [settings, setSettings] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem('kotnex-storefront-settings') || 'null')
    } catch {
      return null
    }
  })
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsError, setReviewsError] = useState(false)
  const [mobilePromoIndex, setMobilePromoIndex] = useState(0)
  const [heroReady, setHeroReady] = useState(false)
  const addToCart = useCartStore((state) => state.addToCart)
  const toggleWishlist = useWishlistStore((state) => state.toggleWishlist)
  const homepage = settings?.homepage || {}
  const instagramUrl = import.meta.env.VITE_INSTAGRAM_URL
  const banners = settings?.banners || {}
  const dynamicCategories = useMemo(
    () =>
      (settings?.categories?.length ? settings.categories : shopCategories).map((category, index) => ({
        ...shopCategories[index],
        ...category,
        // A storefront category must always lead to the matching product filter.
        // This also fixes an older saved "Linen Pants" card that pointed to Trousers.
        href: `/products?category=${encodeURIComponent(category.title)}`,
        image: category.image || shopCategories[index]?.image,
      })),
    [settings]
  )
  const dynamicPromo = {
    ...promoPanels[0],
    title: banners.offerTitle || promoPanels[0].title,
    description: banners.offerSubtitle || promoPanels[0].description,
    href: banners.offerButtonLink || promoPanels[0].href,
    cta: banners.offerButtonText || promoPanels[0].cta,
    image: banners.offer || promoPanels[0].image,
  }
  const newArrivalProducts = products.filter((product) => product.isNewArrival)
  const bestSellerProducts = products.filter((product) => product.featured).slice(0, 4)

  useEffect(() => {
    const timer = window.setTimeout(() => setLoadBelowFold(true), 1800)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => {
      setMobilePromoIndex((current) => (current + 1) % 2)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      getWithRetry('/settings')
        .then(({ data }) => {
          if (active) {
            setSettings(data)
            window.localStorage.setItem('kotnex-storefront-settings', JSON.stringify(data))
          }
        })
        .catch(() => {})
    }, 1800)
    return () => { active = false; window.clearTimeout(timer) }
  }, [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => getWithRetry('/reviews/featured')
      .then(({ data }) => {
        if (active) {
          setReviews(Array.isArray(data) ? data : [])
          setReviewsError(false)
        }
      })
      .catch(() => {
        if (active) {
          setReviews([])
          setReviewsError(true)
        }
      })
      .finally(() => { if (active) setReviewsLoading(false) }), 2500)
    return () => { active = false; window.clearTimeout(timer) }
  }, [])

  const handleAddToCart = (product) => {
    addToCart({
      ...product,
      size: product.sizes?.[0] || 'M',
      quantity: 1,
    })
  }

  return (
    <div className="pb-10">
      <Seo
        title="KOTTNEX | Premium Fashion Store for Men and Women"
        description="Discover premium men and women fashion at KOTTNEX with new arrivals, latest fashion picks, seasonal offers, curated categories, and quality crafted essentials."
        keywords="KOTTNEX fashion store, new arrivals, latest fashion picks, seasonal fashion offers, premium quality clothing, men collection, women collection, premium ecommerce"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'KOTTNEX',
          url: window.location.origin,
          description: 'Premium KOTTNEX fashion homepage featuring new arrivals, latest fashion picks, seasonal offers, quality clothing categories, and best sellers.',
          potentialAction: {
            '@type': 'SearchAction',
            target: `${window.location.origin}/products?search={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />
      <ShowcaseCarousel settings={settings} onFirstImageLoad={() => setHeroReady(true)} />
      <div className={heroReady ? 'transition-opacity duration-200' : 'invisible'}>
      <div className="hidden sm:block">
        <HeroSection />
      </div>

      {(homepage.collections ?? true) && <section className="mx-auto max-w-[1700px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.45em] text-slate-950">Shop by category</p>
          <span className="mx-auto mt-3 block h-0.5 w-10 bg-brand" />
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {dynamicCategories.map((category) => (
            <Link
              key={category.title}
              to={category.href}
              className="group relative min-h-[190px] overflow-hidden rounded-lg bg-slate-200 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_54px_rgba(15,23,42,0.18)] sm:min-h-[440px] lg:min-h-[484px]"
            >
              {category.image ? (
                <img
                  src={optimizedImageUrl(category.image, 720)}
                  srcSet={`${optimizedImageUrl(category.image, 320)} 320w, ${optimizedImageUrl(category.image, 480)} 480w, ${optimizedImageUrl(category.image, 720)} 720w`}
                  sizes="(max-width: 1023px) 50vw, 25vw"
                  alt={`${category.title} category at KOTTNEX`}
                  className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  loading="lazy"
                  width="720"
                  height="900"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/78 via-slate-950/18 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-4">
                <h2 className="font-display text-lg font-extrabold uppercase tracking-[0.08em]">{category.title}</h2>
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold">
                  Explore now
                  <ArrowUpRight size={13} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>}

      <section className="hidden mx-auto max-w-[1500px] px-4 pb-10 sm:block sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          <Link
            to={dynamicPromo.href}
            className="group relative min-h-[260px] overflow-hidden rounded-lg bg-slate-950 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_54px_rgba(15,23,42,0.18)]"
          >
            {dynamicPromo.image ? (
              <img
                src={optimizedImageUrl(dynamicPromo.image, 1400)}
                srcSet={`${optimizedImageUrl(dynamicPromo.image, 700)} 700w, ${optimizedImageUrl(dynamicPromo.image, 1000)} 1000w, ${optimizedImageUrl(dynamicPromo.image, 1400)} 1400w`}
                sizes="(max-width: 1023px) 100vw, 60vw"
                alt="KOTTNEX summer collection menswear fashion offer"
                className="absolute inset-0 h-full w-full object-cover object-center opacity-70 transition duration-700 group-hover:scale-105"
                loading="lazy"
                width="1400"
                height="700"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/68 to-slate-950/8" />
            <div className="relative flex h-full max-w-md flex-col justify-center p-7 text-white sm:p-9">
              <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-white/70">{promoPanels[0].eyebrow}</p>
              <h2 className="mt-4 font-display text-3xl font-extrabold uppercase leading-none sm:text-4xl">
                {dynamicPromo.title}
              </h2>
              <p className="mt-3 text-lg font-bold text-white/90">{dynamicPromo.description}</p>
              <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-slate-950 transition group-hover:bg-cream">
                {dynamicPromo.cta}
                <ArrowUpRight size={15} />
              </span>
            </div>
          </Link>

          <Link
            to={promoPanels[1].href}
            className="group relative min-h-[260px] overflow-hidden rounded-lg bg-[#f5e6dc] shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_54px_rgba(15,23,42,0.14)]"
          >
            {promoPanels[1].image ? (
              <img
                src={optimizedImageUrl(promoPanels[1].image, 900)}
                alt="KOTTNEX premium quality fabric and crafted clothing detail"
                className="absolute inset-y-0 right-0 h-full w-[58%] object-cover opacity-75 transition duration-700 group-hover:scale-105"
                loading="lazy"
                width="900"
                height="600"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-r from-[#f6e8dd] via-[#f6e8dd]/92 to-[#f6e8dd]/18" />
            <div className="relative flex h-full max-w-xs flex-col justify-center p-7 text-slate-950 sm:p-9">
              <Gem size={30} strokeWidth={2.1} />
              <h2 className="mt-5 font-display text-2xl font-extrabold uppercase leading-tight">
                {promoPanels[1].title}
              </h2>
              <p className="mt-3 text-sm font-semibold leading-6 text-slate-700">{promoPanels[1].description}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                {promoPanels[1].cta}
                <ArrowUpRight size={15} />
              </span>
            </div>
          </Link>
        </div>
      </section>

      <section className="mx-auto overflow-hidden px-3 pb-10 sm:hidden">
        <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${mobilePromoIndex * 100}%)` }}>
          <Link to={dynamicPromo.href} className="group relative min-w-full min-h-[260px] overflow-hidden rounded-lg bg-slate-950 shadow-soft">
            {dynamicPromo.image ? <img src={optimizedImageUrl(dynamicPromo.image, 900)} alt="KOTTNEX summer collection menswear fashion offer" width="900" height="600" className="absolute inset-0 h-full w-full object-cover object-center opacity-70" loading="lazy" /> : null}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/68 to-slate-950/8" />
            <div className="relative flex h-full max-w-md flex-col justify-center p-6 text-white">
              <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-white/70">{dynamicPromo.eyebrow}</p>
              <h2 className="mt-4 font-display text-3xl font-extrabold uppercase leading-none">{dynamicPromo.title}</h2>
              <p className="mt-3 text-lg font-bold text-white/90">{dynamicPromo.description}</p>
              <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-slate-950">{dynamicPromo.cta}<ArrowUpRight size={15} /></span>
            </div>
          </Link>

          <Link to={promoPanels[1].href} className="group relative min-w-full min-h-[260px] overflow-hidden rounded-lg bg-[#f5e6dc] shadow-soft">
            {promoPanels[1].image ? <img src={optimizedImageUrl(promoPanels[1].image, 720)} alt="KOTTNEX premium quality fabric and crafted clothing detail" width="720" height="480" className="absolute inset-y-0 right-0 h-full w-[58%] object-cover opacity-75" loading="lazy" /> : null}
            <div className="absolute inset-0 bg-gradient-to-r from-[#f6e8dd] via-[#f6e8dd]/92 to-[#f6e8dd]/18" />
            <div className="relative flex h-full max-w-xs flex-col justify-center p-6 text-slate-950"><Gem size={30} strokeWidth={2.1} /><h2 className="mt-5 font-display text-2xl font-extrabold uppercase leading-tight">{promoPanels[1].title}</h2><p className="mt-3 text-sm font-semibold leading-6 text-slate-700">{promoPanels[1].description}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">{promoPanels[1].cta}<ArrowUpRight size={15} /></span></div>
          </Link>
        </div>
        <div className="mt-3 flex justify-center gap-2">
          {[0, 1].map((index) => <button key={index} type="button" aria-label={`Go to promotion ${index + 1}`} aria-pressed={mobilePromoIndex === index} onClick={() => setMobilePromoIndex(index)} className={`relative h-6 w-6 rounded-full after:absolute after:left-1/2 after:top-1/2 after:h-2.5 after:w-2.5 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:content-[''] ${mobilePromoIndex === index ? 'after:bg-brand' : 'after:bg-sand-300'}`} />)}
        </div>
      </section>

      {(homepage.newArrivals ?? true) && <section className="mx-auto max-w-[1500px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.42em] text-slate-950">New arrivals</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-950 sm:text-3xl">Latest Fashion Picks</h2>
          </div>
          <Link to="/products" className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-950 transition hover:text-brand sm:text-sm">
            View all
            <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-5">
          {productsLoading ? Array.from({ length: 5 }, (_, index) => (
            <div key={index} aria-hidden="true" className="min-h-[350px] animate-pulse rounded-lg bg-sand-100 sm:min-h-[440px]" />
          )) : (newArrivalProducts.length ? newArrivalProducts : products).flatMap(productVariantsForListing).slice(0, 5).map((product) => (
            <ProductCard key={`new-${product.id}`} product={{ ...product, isNewArrival: product.isNewArrival }} />
          ))}
        </div>
      </section>}

      {(homepage.bestSellers ?? true) && <section className="mx-auto max-w-[1500px] px-4 pb-10 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.42em] text-slate-950">Best sellers</p>
          <Link to="/products" className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-950 transition hover:text-brand">
            View all products
            <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {productsLoading ? Array.from({ length: 4 }, (_, index) => (
            <div key={index} aria-hidden="true" className="min-h-[278px] animate-pulse rounded-lg bg-sand-100" />
          )) : bestSellerProducts.map((product) => (
            <article
              key={`best-${product.id}`}
              className="group grid min-h-[278px] grid-cols-[44%_1fr] overflow-hidden rounded-lg border border-sand-200 bg-[#f3eee8] shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_42px_rgba(15,23,42,0.13)]"
            >
              <Link to={`/products/${product.id}`} className="relative block overflow-hidden bg-sand-100">
                {product.image ? (
                  <img
                    src={optimizedImageUrl(product.image, 700)}
                    srcSet={`${optimizedImageUrl(product.image, 320)} 320w, ${optimizedImageUrl(product.image, 480)} 480w, ${optimizedImageUrl(product.image, 700)} 700w`}
                    sizes="(max-width: 767px) 44vw, (max-width: 1279px) 22vw, 165px"
                    alt={`${product.name} best seller at KOTTNEX`}
                    className="h-full min-h-[278px] w-full object-cover transition duration-700 group-hover:scale-105"
                    loading="lazy"
                    width="700"
                    height="900"
                  />
                ) : (
                  <div className="flex h-full min-h-[278px] w-full items-center justify-center text-xs font-bold text-slate-500">No image</div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-950">
                  {product.category}
                </span>
              </Link>

              <div className="flex min-w-0 flex-col p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/products/${product.id}`} className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-extrabold leading-tight text-slate-950">{product.name}</h3>
                    <p className="mt-1 text-[11px] font-semibold text-slate-500">{product.gender} Collection</p>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Save ${product.name}`}
                    onClick={() => toggleWishlist(product)}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 transition hover:text-brand"
                  >
                    <Heart size={14} />
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-1 text-[11px] font-bold text-slate-700">
                  <Star size={12} className="fill-brand text-brand" />
                  {product.rating.toFixed(1)}
                  <span className="font-semibold text-slate-600">({product.stock})</span>
                </div>

                <p className="mt-1 text-sm font-extrabold text-slate-950">Rs. {product.price.toLocaleString('en-IN')}</p>

                <button
                  type="button"
                  onClick={() => handleAddToCart(product)}
                  className="mt-auto inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-slate-950 px-3 text-[11px] font-extrabold text-white transition hover:bg-brand"
                >
                  <ShoppingCart size={14} />
                  Add to Cart
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>}

      <div className="sm:hidden">
        <HeroSection />
      </div>

      <section className="mx-auto mt-4 max-w-[1500px] px-4 pb-10 sm:mt-0 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-[calc(22rem+40px)] grid-cols-2 gap-2 sm:max-w-none sm:gap-0 sm:grid-cols-2 lg:grid-cols-4 sm:overflow-hidden sm:rounded-lg sm:border sm:border-sand-200 sm:bg-[#f7eee8] sm:shadow-soft">
          {trustHighlights.map((item, index) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className={`flex min-h-[72px] rounded-lg border border-[#e6cbbd] bg-[#f7eee8] items-center justify-center gap-2 px-2 py-2.5 sm:min-h-[86px] sm:gap-3 sm:rounded-none sm:border-0 sm:px-6 sm:py-4 ${
                  index > 0 ? 'sm:border-l sm:border-t-0' : ''
                } ${index === 2 ? 'sm:border-t lg:border-t-0' : ''}`}
              >
                <Icon size={30} strokeWidth={1.8} className="shrink-0 text-slate-800" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-950">{item.title}</h3>
                  <p className="mt-0.5 text-xs font-semibold text-slate-600">{item.description}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1500px] gap-8 px-4 pb-10 sm:px-6 lg:grid-cols-[0.95fr_0.08fr_1.55fr] lg:px-8">
        <div className="min-h-[270px]">
          <h2 className="text-lg font-extrabold uppercase tracking-[0.08em] text-slate-950">What our customers say</h2>
          {reviewsLoading && <div className="mt-4 rounded-lg bg-[#f7eee8] p-6 text-sm font-semibold text-slate-600" role="status">Loading customer reviews…</div>}
          {!reviewsLoading && reviewsError && <div className="mt-4 rounded-lg bg-red-50 p-6 text-sm font-semibold text-red-700" role="alert">Customer reviews are unavailable right now. Please try again later.</div>}
          {!reviewsLoading && !reviewsError && reviews.length === 0 && <div className="mt-4 rounded-lg bg-[#f7eee8] p-6 text-sm font-semibold text-slate-600">No customer reviews have been published yet.</div>}
          {!reviewsLoading && !reviewsError && <ReviewCarousel reviews={reviews} />}
        </div>

        <div className="hidden h-full w-px bg-[#e6cbbd] lg:block" />

        {socialGallery.length && instagramUrl ? <div>
          <h2 className="text-lg font-extrabold uppercase tracking-[0.08em] text-slate-950">Follow us @KOTTNEX.apparels</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
            {socialGallery.map((image, index) => (
              <a
                key={image}
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group block aspect-[1.06/1] overflow-hidden rounded-lg bg-sand-100 shadow-soft"
                aria-label={`View KOTTNEX social post ${index + 1}`}
              >
                <img
                  src={image}
                  alt={`KOTTNEX apparel social post ${index + 1}`}
                  width="640"
                  height="604"
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  loading="lazy"
                />
              </a>
            ))}
          </div>
        </div> : null}
      </section>
      </div>
    </div>
  )
}
