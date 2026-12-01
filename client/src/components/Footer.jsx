import { Link } from 'react-router-dom'
import { ArrowUpRight, Instagram, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Truck } from 'lucide-react'
import BrandLogo from './BrandLogo'

const categoryLinks = [
  { label: 'Jeans', to: '/products?category=Jeans' },
  { label: 'Shirts', to: '/products?category=Shirts' },
  { label: 'Trousers', to: '/products?category=Trousers' },
  { label: 'T-Shirts', to: '/products?category=T-Shirts' },
]

const shopLinks = [
  { label: 'New Arrivals', to: '/products' },
  { label: 'Men', to: '/products?gender=Men' },
  { label: 'Women', to: '/products?gender=Women' },
  { label: 'Wishlist', to: '/wishlist' },
]

const informationLinks = [
  { label: 'About Us', to: '/about-us' },
  { label: 'Contact Us', to: '/contact-us' },
  { label: 'Shipping Policy', to: '/shipping-policy' },
  { label: 'Return & Refund Policy', to: '/return-refund-policy' },
  { label: 'Cancellation Policy', to: '/cancellation-policy' },
  { label: 'Coupon & Discount Policy', to: '/coupon-discount-policy' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms & Conditions', to: '/terms-and-conditions' },
  { label: 'Cookie Preferences', to: '/cookie-preferences' },
]

export default function Footer() {
  const instagramUrl = import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/kottnex?stkn=MW01d2VnYmt5ZTQxNQ=='
  return (
    <footer className="mt-20 border-t border-[#ead8cc] bg-[#fbf3ec] text-slate-900">
      <div className="mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr_0.8fr_0.95fr_1.1fr]">
          <div className="col-span-2 lg:col-span-1">
            <BrandLogo className="h-16 sm:h-20" />
            <p className="mt-5 max-w-md text-sm font-medium leading-7 text-slate-600">
              Premium everyday apparel made for clean fits, durable comfort, and a polished shopping experience.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#e3c7b7] bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-slate-800">
                <Truck size={15} />
                Fast Delivery
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#e3c7b7] bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-slate-800">
                <ShieldCheck size={15} />
                Secure Checkout
              </span>
            </div>
            <div className="mt-5 flex items-center gap-3">
              <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e3c7b7] bg-white/85 text-[#9e3d69] transition hover:-translate-y-0.5 hover:border-[#c98eab] hover:bg-white" aria-label="Visit KOTTNEX on Instagram (opens in a new tab)">
                <Instagram size={18} strokeWidth={2.25} />
              </a>
              <a href="https://wa.me/916291503732" target="_blank" rel="noopener noreferrer" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e3c7b7] bg-white/85 text-[#318857] transition hover:-translate-y-0.5 hover:border-[#8fc7a8] hover:bg-white" aria-label="Chat with KOTTNEX on WhatsApp (opens in a new tab)">
                <MessageCircle size={18} strokeWidth={2.25} />
              </a>
              <a href="mailto:kottnexapparelspvt.ltd@gmail.com" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e3c7b7] bg-white/85 text-[#a65049] transition hover:-translate-y-0.5 hover:border-[#d7a29d] hover:bg-white" aria-label="Email KOTTNEX">
                <Mail size={18} strokeWidth={2.25} />
              </a>
            </div>
          </div>

          <div className="order-1 lg:order-none">
            <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-slate-700">Shop</p>
            <nav className="mt-5 space-y-3">
              {shopLinks.map((link) => (
                <Link key={link.label} to={link.to} className="block text-sm font-bold text-slate-700 transition hover:text-brand">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="order-3 col-span-2 lg:order-none lg:col-span-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-slate-700">Information</p>
            <nav className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 lg:block lg:space-y-3">
              {informationLinks.map((link) => (
                <Link key={link.label} to={link.to} className="block text-sm font-bold text-slate-700 transition hover:text-brand">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="order-2 lg:order-none">
            <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-slate-700">Categories</p>
            <nav className="mt-5 space-y-3">
              {categoryLinks.map((link) => (
                <Link key={link.label} to={link.to} className="block text-sm font-bold text-slate-700 transition hover:text-brand">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="order-4 col-span-2 rounded-lg border border-[#e3c7b7] bg-white/75 p-5 lg:order-none lg:col-span-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-slate-700">Support</p>
            <div className="mt-5 space-y-4 text-sm font-semibold text-slate-700">
              <a href="mailto:kottnexapparelspvt.ltd@gmail.com" className="flex min-w-0 items-center gap-3 transition hover:text-brand">
                <Mail size={17} className="shrink-0" />
                <span className="break-all">kottnexapparelspvt.ltd@gmail.com</span>
              </a>
              <a href="tel:+916291503732" className="flex items-center gap-3 transition hover:text-brand">
                <Phone size={17} />
                +91 62915 03732
              </a>
              <a href="tel:+918777627393" className="flex items-center gap-3 transition hover:text-brand">
                <Phone size={17} />
                +91 87776 27393
              </a>
              <p className="flex items-center gap-3">
                <MapPin size={17} />
                <span>18, Dent Mission Road,<br />Khiddirpore, Kolkata, West Bengal - 700023</span>
              </p>
              <p className="border-t border-[#e3c7b7] pt-3 text-xs leading-5 text-slate-600">KOTTNEX Apparels Private Limited<br />GSTIN: 19AAMCK9235A1ZE</p>
            </div>
            <Link
              to="/products"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-950 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-brand"
            >
              Explore Collection
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-[#e3c7b7] pt-5 text-sm font-semibold text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>Copyright 2026 KOTTNEX. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="transition hover:text-brand">Privacy</Link>
            <Link to="/terms-and-conditions" className="transition hover:text-brand">Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
