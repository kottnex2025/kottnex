import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle, Star } from 'lucide-react'
import { optimizedImageUrl } from '../lib/imageUrl'

export default function ReviewCarousel({ reviews = [] }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStart = useRef(null)
  const hasReviews = reviews.length > 0

  useEffect(() => setActiveIndex(0), [reviews.length])
  useEffect(() => {
    if (!hasReviews || reviews.length < 2 || paused) return undefined
    const timer = window.setInterval(() => setActiveIndex((current) => (current + 1) % reviews.length), 5000)
    return () => window.clearInterval(timer)
  }, [hasReviews, paused, reviews.length])

  if (!hasReviews) return null
  const review = reviews[activeIndex]
  const previous = () => setActiveIndex((current) => (current - 1 + reviews.length) % reviews.length)
  const next = () => setActiveIndex((current) => (current + 1) % reviews.length)
  const onTouchEnd = (event) => {
    if (touchStart.current === null) return
    const distance = event.changedTouches[0].clientX - touchStart.current
    touchStart.current = null
    if (Math.abs(distance) > 45) distance > 0 ? previous() : next()
  }

  return (
    <div className="mt-4 overflow-hidden rounded-lg bg-[#f7eee8] shadow-soft" aria-roledescription="carousel" aria-label="Customer reviews" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onTouchStart={(event) => { touchStart.current = event.touches[0].clientX }} onTouchEnd={onTouchEnd}>
      <div className="min-h-[210px] p-5 transition-opacity duration-300 ease-out" key={review.id || activeIndex} aria-live="polite">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-extrabold text-slate-950">{review.images?.[0]?.url ? <img src={optimizedImageUrl(review.images[0].url, 128)} alt="" width="128" height="128" loading="lazy" className="h-full w-full object-cover" /> : (review.customerName || 'KB').slice(0, 2).toUpperCase()}</div>
          <div className="min-w-0"><div className="flex items-center gap-2"><h3 className="text-sm font-extrabold text-slate-950">{review.customerName}</h3>{review.verifiedPurchase && <CheckCircle aria-label="Verified purchase" size={15} className="fill-slate-950 text-white" />}</div><div className="mt-1 flex gap-0.5 text-slate-950" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }).map((_, index) => <Star key={index} size={13} aria-hidden="true" className={index < Number(review.rating || 0) ? 'fill-slate-950' : 'text-sand-300'} />)}</div></div>
        </div>
        <p className="mt-5 text-sm font-semibold leading-6 text-slate-700">&quot;{review.comment}&quot;</p>
        {review.productName && <p className="mt-3 text-xs font-bold text-slate-500">{review.productName}</p>}
      </div>
      {reviews.length > 1 && <div className="flex items-center justify-between px-5 pb-5"><button type="button" onClick={previous} aria-label="Previous customer review" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-950 shadow-soft transition hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"><ArrowLeft size={18} /></button><div className="flex gap-1.5" aria-label={`Review ${activeIndex + 1} of ${reviews.length}`}>{reviews.map((item, index) => <button type="button" key={item.id || index} onClick={() => setActiveIndex(index)} aria-label={`Go to review ${index + 1}`} aria-current={index === activeIndex ? 'true' : undefined} className={`h-2 w-2 rounded-full transition ${index === activeIndex ? 'bg-slate-950' : 'bg-sand-300 hover:bg-sand-400'}`} />)}</div><button type="button" onClick={next} aria-label="Next customer review" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-950 shadow-soft transition hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"><ArrowRight size={18} /></button></div>}
    </div>
  )
}
