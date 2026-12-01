import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Heart, Package, Search, ShoppingBag, User, X } from 'lucide-react'
import { SignedIn, SignedOut, useClerk, useUser } from '@clerk/clerk-react'
import { useCartStore } from '../store/cartStore'
import { useWishlistStore } from '../store/wishlistStore'
import accountIcon from '../assets/account-icon.svg?url'
import BrandLogo from './BrandLogo'
import useSessionUser from '../hooks/useSessionUser'

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Products', to: '/products' },
  { label: 'Men', to: '/products?gender=Men' },
  { label: 'Women', to: '/products?gender=Women' },
]

function NavLinks({ onNavigate }) {
  const location = useLocation()

  return navItems.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      onClick={onNavigate}
      className={() => {
        const [pathname, search = ''] = item.to.split('?')
        const currentSearch = location.search.replace(/^\?/, '')
        const matchesPath = location.pathname === pathname
        const matchesSearch = search ? currentSearch === search : true
        const isActive = matchesPath && matchesSearch

        return `text-sm font-semibold transition ${isActive ? 'text-brand' : 'text-slate-600 hover:text-slate-900'}`
      }}
    >
      {item.label}
    </NavLink>
  ))
}

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const accountMenuRef = useRef(null)
  const mobileSearchInputRef = useRef(null)
  const navigate = useNavigate()
  const cartCount = useCartStore((state) => state.getCartCount())
  const wishlistCount = useWishlistStore((state) => state.getWishlistCount())
  const { signOut } = useClerk()
  const { user } = useUser()
  const { isAdmin } = useSessionUser()

  function handleLogout() {
    signOut()
    setMobileOpen(false)
    setAccountOpen(false)
    navigate('/')
  }

  function submitSearch(event) {
    event.preventDefault()
    const query = searchQuery.trim()
    navigate(query ? `/products?search=${encodeURIComponent(query)}` : '/products')
    setMobileOpen(false)
    setMobileSearchOpen(false)
  }

  useEffect(() => {
    function handlePointerDown(event) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setAccountOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  useEffect(() => {
    if (mobileSearchOpen) mobileSearchInputRef.current?.focus()
  }, [mobileSearchOpen])

  return (
    <header className="sticky top-0 z-40 border-b border-white/70 bg-white backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[76rem] items-center justify-between gap-3 px-4 py-2.5 sm:px-5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-7">
        <Link to="/" className="flex shrink-0 items-center xl:-translate-x-32">
          <BrandLogo compact className="h-11 sm:h-12" />
        </Link>

        <div className="hidden items-center gap-6 lg:flex lg:justify-self-center xl:gap-10">
          <nav className="flex items-center gap-8 xl:-translate-x-20 xl:gap-10 min-[1400px]:-translate-x-32">
            <NavLinks />
          </nav>

          <form onSubmit={submitSearch} className="hidden w-56 items-center border border-sand-300 bg-white focus-within:border-slate-500 xl:flex min-[1400px]:w-80 min-[1400px]:-translate-x-16">
            <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search products" aria-label="Search products" className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-slate-400" />
            <button type="submit" aria-label="Search products" title="Search products" className="inline-flex h-9 w-9 items-center justify-center text-slate-700"><Search size={17} /></button>
          </form>
        </div>

        <div className="hidden shrink-0 items-center gap-3 lg:flex lg:justify-self-end xl:-mr-10 xl:gap-5 min-[1400px]:-mr-32">
          <Link to="/products" aria-label="Search products" title="Search products" className="inline-flex h-10 w-10 items-center justify-center border border-sand-300 text-slate-700 xl:hidden"><Search size={17} /></Link>
          <Link to="/wishlist" className="relative rounded-full border border-sand-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 transition hover:bg-white">
            <span className="inline-flex items-center gap-1.5">
              <Heart size={15} />
              Wishlist
            </span>
            {wishlistCount > 0 && (
              <span className="absolute -right-2 -top-2 inline-flex min-h-6 min-w-6 items-center justify-center rounded-full bg-slate-900 px-1.5 text-xs font-bold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link to="/cart" className="relative rounded-full border border-sand-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 transition hover:bg-white">
            <span className="inline-flex items-center gap-1.5">
              <ShoppingBag size={15} />
              Cart
            </span>
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 inline-flex min-h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>

          <SignedIn>
            {isAdmin && (
              <Link to="/admin" className="rounded-full border border-sand-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 transition hover:bg-white">
                Admin
              </Link>
            )}
            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-label="Open My Account"
              title="My Account"
              className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-sand-300 bg-slate-950 text-sm font-bold text-white transition hover:scale-105"
            >
              {user?.imageUrl ? <img src={user.imageUrl} alt="" width="36" height="36" className="h-full w-full object-cover" /> : <User size={14} />}
            </button>
          </SignedIn>
          <SignedOut>
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((value) => !value)}
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                className="inline-flex h-11 w-11 items-center justify-center transition duration-300 hover:-translate-y-0.5"
              >
                <img src={accountIcon} alt="" width="25" height="25" className="h-[25px] w-[25px] object-contain" />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-3 w-52 rounded-2xl border border-sand-300 bg-white p-2 shadow-soft"
                >
                  <Link
                    to="/login"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="block rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-cream"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="mt-1 block rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </SignedOut>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileSearchOpen((value) => !value)
            setMobileOpen(false)
          }}
          aria-label={mobileSearchOpen ? 'Close product search' : 'Search products'}
          aria-expanded={mobileSearchOpen}
          className="ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-800 lg:hidden"
        >
          {mobileSearchOpen ? <X size={18} /> : <Search size={20} />}
        </button>

        <Link
          to="/cart"
          aria-label={`Cart with ${cartCount} item${cartCount === 1 ? '' : 's'}`}
          className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-800 lg:hidden"
        >
          <ShoppingBag size={17} />
          {cartCount > 0 && <span className="absolute -right-1.5 -top-1.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{cartCount}</span>}
        </Link>

        <button
          type="button"
          onClick={() => {
            setMobileOpen((value) => !value)
            setMobileSearchOpen(false)
          }}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-800 lg:hidden"
        >
          {mobileOpen ? (
            <X size={18} />
          ) : (
            <span className="flex flex-col gap-1.5">
              <span className="h-0.5 w-5 rounded-full bg-current" />
              <span className="h-0.5 w-5 rounded-full bg-current" />
              <span className="h-0.5 w-5 rounded-full bg-current" />
            </span>
          )}
        </button>
      </div>

      {mobileSearchOpen && (
        <div className="border-t border-sand-200 bg-white px-4 py-3 lg:hidden">
          <form onSubmit={submitSearch} className="flex items-center border border-sand-300 bg-white focus-within:border-slate-500">
            <input ref={mobileSearchInputRef} type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search products" aria-label="Search products" className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm outline-none" />
            <button type="submit" aria-label="Search products" className="inline-flex h-10 w-10 items-center justify-center text-slate-700"><Search size={18} /></button>
          </form>
        </div>
      )}

      {mobileOpen && (
        <div className="border-t border-sand-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-4">
            <NavLinks onNavigate={() => setMobileOpen(false)} />
            <Link to="/wishlist" onClick={() => setMobileOpen(false)} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Heart size={16} />
              Wishlist ({wishlistCount})
            </Link>
            <SignedIn>
              <>
                <Link to="/account" onClick={() => setMobileOpen(false)} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <User size={16} />
                  Account
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Package size={16} />
                    Admin
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="text-left text-sm font-semibold text-slate-700">
                  Logout
                </button>
              </>
            </SignedIn>
            <SignedOut>
              <div className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-cream/70 px-3 py-3">
                <span className="inline-flex h-11 w-11 items-center justify-center">
                  <img src={accountIcon} alt="" width="31" height="31" className="h-[31px] w-[31px] object-contain" />
                </span>
                <Link to="/login" onClick={() => setMobileOpen(false)} className="rounded-full border border-sand-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
                  Login
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
                  Sign up
                </Link>
              </div>
            </SignedOut>
          </div>
        </div>
      )}
    </header>
  )
}


