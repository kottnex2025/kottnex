import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { optimizedImageUrl } from '../lib/imageUrl'

const slides = [
  {
    eyebrow: 'Member edit',
    title: 'Explore shirts',
    description: 'Resort cottons, textured linens, and clean silhouettes designed to stand out from the first glance.',
    cta: { label: 'Shop shirts', to: '/products?category=Shirts' },
    images: [
      {
        src: '',
        alt: 'Man wearing a soft yellow shirt from the KOTTNEX summer collection.',
        caption: 'Sun-washed cotton',
      },
      {
        src: '',
        alt: 'Man in a relaxed cream shirt holding a drink for the KOTTNEX vacation edit.',
        caption: 'Holiday neutrals',
      },
      {
        src: '',
        alt: 'Model wearing a striped linen shirt with sunglasses in a premium editorial style.',
        caption: 'Textured linen',
      },
    ],
  },
  {
    eyebrow: 'Women spotlight',
    title: 'Light layers',
    description: 'Breathable wardrobe staples curated for elevated daily dressing and polished seasonal transitions.',
    cta: { label: 'Shop women', to: '/products?gender=Women' },
    images: [
      {
        src: '',
        alt: 'Woman styling a premium shirt from the KOTTNEX women collection outdoors.',
        caption: 'Relaxed tailoring',
      },
      {
        src: '',
        alt: 'Woman in a minimal fashion portrait representing a clean premium clothing collection.',
        caption: 'Modern essentials',
      },
      {
        src: '',
        alt: 'Woman wearing elevated casual basics from a premium ecommerce fashion campaign.',
        caption: 'Everyday premium',
      },
    ],
  },
  {
    eyebrow: 'Denim focus',
    title: 'Built for movement',
    description: 'Sharp denim fits and versatile trousers made to keep a premium line from day plans to evening wear.',
    cta: { label: 'View denim', to: '/products' },
    images: [
      {
        src: '',
        alt: 'Premium raw denim jeans photographed for a KOTTNEX product campaign.',
        caption: 'Raw denim',
      },
      {
        src: '',
        alt: 'Tailored trousers styled in a premium fashion catalogue setting.',
        caption: 'Tailored drape',
      },
      {
        src: '',
        alt: 'Streetwear-inspired denim styling for an ecommerce storefront hero section.',
        caption: 'Street ready',
      },
    ],
  },
  {
    eyebrow: 'Weekend edit',
    title: 'Off-duty polish',
    description: 'Clean sneakers, statement layers, and easy textures arranged into a sharper off-duty visual story.',
    cta: { label: 'Shop all products', to: '/products' },
    images: [
      {
        src: '',
        alt: 'White premium sneakers featured in a clean ecommerce collection showcase.',
        caption: 'Premium sneakers',
      },
      {
        src: '',
        alt: 'Editorial menswear portrait styled for a premium fashion campaign.',
        caption: 'Weekend layers',
      },
      {
        src: '',
        alt: 'Minimal t-shirt styling in a professional online fashion storefront banner.',
        caption: 'Refined basics',
      },
    ],
  },
  {
    eyebrow: 'Signature drop',
    title: 'Designed to convert',
    description: 'A bold, editorial storefront moment that helps shoppers discover collections faster and stay engaged longer.',
    cta: { label: 'Discover KOTTNEX', to: '/products' },
    images: [
      {
        src: '',
        alt: 'Premium ecommerce fashion portrait styled to highlight a seasonal collection launch.',
        caption: 'Campaign portrait',
      },
      {
        src: '',
        alt: 'Model styling a polished modern outfit for a premium fashion editorial.',
        caption: 'Modern campaign',
      },
      {
        src: '',
        alt: 'Fashion model in a premium branded editorial designed for an online store homepage.',
        caption: 'Hero finish',
      },
    ],
  },
]

const ROTATION_MS = 4500
// This is the currently published first hero. It lets a fresh visitor start
// downloading the real LCP image before React and the settings API complete.
// The saved storefront configuration replaces it after the response arrives.
const BOOTSTRAP_HERO_SLIDES = [
  {
    title: 'Explore shirts',
    subtitle: 'Premium seasonal edits curated for KOTTNEX.',
    buttonText: 'Shop shirts',
    buttonLink: '/products?category=Shirts',
    images: [
      'https://res.cloudinary.com/dkmi36fh6/image/upload/v1788934563/kotnex/homepage/banners/hero/slide-1/ei1xwhoa9keypih1foik.jpg',
      'https://res.cloudinary.com/dkmi36fh6/image/upload/v1788934771/kotnex/homepage/banners/hero/slide-1/ennrg4izzta8kn9lgjri.jpg',
      'https://res.cloudinary.com/dkmi36fh6/image/upload/v1788934572/kotnex/homepage/banners/hero/slide-1/hxxhn5w1d1llli4vy8p2.jpg',
    ],
  },
]
export default function ShowcaseCarousel({ settings, onFirstImageLoad }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [activeMobileIndex, setActiveMobileIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 639px)').matches)
  const [preloadedSlideIndexes, setPreloadedSlideIndexes] = useState(() => new Set([0]))
  const touchStartX = useRef(null)
  const firstImageLoaded = useRef(false)

  function notifyFirstImageLoad() {
    if (firstImageLoaded.current) return
    firstImageLoaded.current = true
    onFirstImageLoad?.()
  }

  function heroImageUrl(url, width) {
    return optimizedImageUrl(url, width, 'eco')
  }
  // Hero content comes only from the saved storefront configuration. Older
  // hard-coded test images must never flash before that configuration arrives.
  const configuredHeroSlides = Array.isArray(settings?.heroSlides)
    ? settings.heroSlides.filter((slide) => Array.isArray(slide?.images) && slide.images.some(Boolean))
    : []
  const heroSlides = configuredHeroSlides.length ? configuredHeroSlides : BOOTSTRAP_HERO_SLIDES
  const displaySlides = slides.slice(0, 3).map((slide, index) => {
    const adminSlide = heroSlides[index] || {}
    return {
      ...slide,
      title: adminSlide.title || slide.title,
      description: adminSlide.subtitle || slide.description,
      cta: {
        label: adminSlide.buttonText || slide.cta.label,
        // Old storefront data used a gender-only link for this CTA. Its label
        // promises Shirts, so make the destination apply that exact filter.
        to: (adminSlide.buttonText || slide.cta.label).toLowerCase() === 'shop shirts'
          ? '/products?category=Shirts'
          : (adminSlide.buttonLink || slide.cta.to),
      },
      images: slide.images.map((image, imageIndex) => ({
        ...image,
        src: adminSlide.images?.[imageIndex] || image.src,
      })).filter((image) => image.src),
    }
  }).filter((slide) => slide.images.length)
  const mobileSlides = displaySlides.flatMap((slide, slideIndex) => slide.images.map((image) => ({ ...image, slide, slideIndex })))

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)')
    const updateViewport = () => setIsMobile(media.matches)
    media.addEventListener('change', updateViewport)
    return () => media.removeEventListener('change', updateViewport)
  }, [])

  useEffect(() => {
    if (!displaySlides.length) return undefined

    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    const isFastConnection = connection?.effectiveType === '4g' && !connection?.saveData
    const nextSlideIndex = (activeIndex + 1) % displaySlides.length
    // The visible hero always gets priority. Once it has had a head start, warm
    // the next slide so carousel movement never reveals an empty image area.
    const preloadTimer = window.setTimeout(() => {
      setPreloadedSlideIndexes((current) => {
        if (current.has(nextSlideIndex)) return current
        return new Set([...current, nextSlideIndex])
      })
    }, isFastConnection ? 700 : 2400)

    return () => window.clearTimeout(preloadTimer)
  }, [activeIndex, displaySlides.length])

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || isPaused || displaySlides.length === 0) {
      return undefined
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % displaySlides.length)
    }, ROTATION_MS)

    return () => window.clearInterval(timer)
  }, [isPaused, displaySlides.length])

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || isPaused || mobileSlides.length === 0) return undefined

    // Keep the first, preloaded hero on screen long enough for mobile LCP,
    // then continue the normal automatic carousel rotation.
    let interval
    const initialTimer = window.setTimeout(() => {
      interval = window.setInterval(() => {
        setActiveMobileIndex((current) => (current + 1) % mobileSlides.length)
      }, ROTATION_MS)
    }, 5000)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(interval)
    }
  }, [isPaused, mobileSlides.length])

  if (!displaySlides.length) {
    return <section className="mx-auto max-w-[1600px] px-4 pt-4 sm:px-6 lg:px-8" aria-busy="true"><div className="h-[520px] rounded-[5%] bg-slate-200 sm:h-[460px] lg:h-[600px]" /></section>
  }

  function handleTouchEnd(event) {
    if (touchStartX.current === null) return
    const distance = event.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(distance) < 40) return
    setActiveMobileIndex((current) => (current + (distance < 0 ? 1 : -1) + mobileSlides.length) % mobileSlides.length)
  }

  return (
    <section
      className="mx-auto max-w-[1600px] px-4 pt-4 sm:px-6 lg:px-8"
      aria-roledescription="carousel"
      aria-label="KOTTNEX featured collections"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="overflow-hidden rounded-[5%] border border-white/70 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.14)]">
        <div
          className="hidden transition-transform duration-700 ease-out sm:flex"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {displaySlides.map((slide, slideIndex) => (
            <article key={slide.title} className="min-w-full">
              <div className="grid gap-1 bg-white sm:grid-cols-2 lg:grid-cols-[1.1fr_1.1fr_1fr]">
                {slide.images.map((image, imageIndex) => (
                  <div
                    key={image.src}
                    className={`group relative min-h-[390px] overflow-hidden bg-slate-200 sm:min-h-[420px] lg:min-h-[560px] ${
                      imageIndex === 1 ? 'hidden sm:block' : ''
                    } ${
                      imageIndex === 2 ? 'hidden lg:block' : ''
                    }`}
                  >
                    <img
                      src={!isMobile && preloadedSlideIndexes.has(slideIndex) ? heroImageUrl(image.src, 1200) : undefined}
                      srcSet={!isMobile && preloadedSlideIndexes.has(slideIndex) ? `${heroImageUrl(image.src, 640)} 640w, ${heroImageUrl(image.src, 900)} 900w, ${heroImageUrl(image.src, 1200)} 1200w` : undefined}
                      sizes="(max-width: 1023px) 50vw, 34vw"
                      alt={image.alt}
                      loading={!isMobile && preloadedSlideIndexes.has(slideIndex) ? 'eager' : 'lazy'}
                      fetchPriority={slideIndex === 0 && imageIndex === 0 ? 'high' : undefined}
                      onLoad={slideIndex === 0 && imageIndex === 0 ? notifyFirstImageLoad : undefined}
                      onError={slideIndex === 0 && imageIndex === 0 ? notifyFirstImageLoad : undefined}
                      width="1200"
                      height="960"
                      className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />

                    {imageIndex === 0 && (
                      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 lg:p-10">
                        <p className="text-[11px] uppercase tracking-[0.45em] text-white/70">{slide.eyebrow}</p>
                        <h2 className="mt-4 max-w-md font-display text-4xl font-bold uppercase leading-none text-[#f6ea55] sm:text-5xl lg:text-7xl">
                          {slide.title}
                        </h2>
                        <p className="mt-5 max-w-md text-sm leading-7 text-white/85 sm:text-base">
                          {slide.description}
                        </p>
                        <Link to={slide.cta.to} className="btn-primary mt-6">
                          {slide.cta.label}
                        </Link>
                      </div>
                    )}

                    {imageIndex !== 0 && (
                      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                        <p className="text-xs uppercase tracking-[0.35em] text-white/70">{image.caption}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div
          className="flex transition-transform duration-700 ease-out sm:hidden"
          style={{ transform: `translateX(-${activeMobileIndex * 100}%)` }}
          onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; setIsPaused(true) }}
          onTouchEnd={(event) => { handleTouchEnd(event); setIsPaused(false) }}
          onTouchCancel={() => { touchStartX.current = null; setIsPaused(false) }}
        >
          {mobileSlides.map((item, index) => (
            <article key={item.src} className="relative min-w-full min-h-[520px] overflow-hidden bg-slate-200">
              <img src={isMobile && index === activeMobileIndex ? heroImageUrl(item.src, 900) : undefined} srcSet={isMobile && index === activeMobileIndex ? `${heroImageUrl(item.src, 480)} 480w, ${heroImageUrl(item.src, 720)} 720w, ${heroImageUrl(item.src, 900)} 900w` : undefined} sizes="100vw" alt={item.alt} loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : undefined} onLoad={index === 0 ? notifyFirstImageLoad : undefined} onError={index === 0 ? notifyFirstImageLoad : undefined} width="900" height="1200" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <p className="text-[11px] uppercase tracking-[0.35em] text-white/70">{item.slide.eyebrow}</p>
                <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-none text-[#f6ea55]">{item.slide.title}</h2>
                <p className="mt-4 text-sm leading-6 text-white/85">{item.slide.description}</p>
                <Link to={item.slide.cta.to} className="btn-primary mt-5">{item.slide.cta.label}</Link>
              </div>
            </article>
          ))}
        </div>

        <div className="flex items-center justify-end gap-4 border-t border-sand-200 bg-white px-5 py-4 sm:justify-between sm:px-8">
          <p className="hidden text-xs uppercase tracking-[0.35em] text-slate-500 sm:block">
            Auto-rotating collection showcase
          </p>
          <div className="hidden items-center gap-3 sm:flex">
            {displaySlides.map((slide, index) => (
              <button
                key={slide.title}
                type="button"
                aria-label={`Go to slide ${index + 1}`}
                aria-pressed={activeIndex === index}
                onClick={() => setActiveIndex(index)}
                className={`relative h-6 w-6 rounded-full transition after:absolute after:left-1/2 after:top-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:content-[''] ${
                  activeIndex === index ? 'after:scale-110 after:bg-brand after:ring-4 after:ring-brand/15' : 'after:bg-sand-300 hover:after:bg-sand-400'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-3 sm:hidden">
            {mobileSlides.map((item, index) => (
              <button
                key={item.src}
                type="button"
                aria-label={`Go to mobile slide ${index + 1}`}
                aria-pressed={activeMobileIndex === index}
                onClick={() => setActiveMobileIndex(index)}
                className={`relative h-6 w-6 rounded-full transition after:absolute after:left-1/2 after:top-1/2 after:h-2.5 after:w-2.5 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:content-[''] ${
                  activeMobileIndex === index ? 'after:scale-110 after:bg-brand after:ring-4 after:ring-brand/15' : 'after:bg-sand-300 hover:after:bg-sand-400'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
