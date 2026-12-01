import { create } from 'zustand'

function getStoredWishlist() {
  try {
    const storedWishlist = localStorage.getItem('kotnex_wishlist')
    return storedWishlist ? JSON.parse(storedWishlist) : []
  } catch {
    return []
  }
}

function persistWishlist(items) {
  try { localStorage.setItem('kotnex_wishlist', JSON.stringify(items)) } catch { /* Wishlist still works for the current session. */ }
}

export const useWishlistStore = create((set, get) => ({
  items: getStoredWishlist(),

  toggleWishlist: (product) =>
    set((state) => {
      const exists = state.items.some((item) => item.id === product.id)
      const nextItems = exists
        ? state.items.filter((item) => item.id !== product.id)
        : [...state.items, product]

      persistWishlist(nextItems)
      return { items: nextItems }
    }),

  isWishlisted: (productId) => get().items.some((item) => item.id === productId),
  getWishlistCount: () => get().items.length,
}))
