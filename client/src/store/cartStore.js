import { create } from 'zustand'

function getStoredCart() {
  try {
    const storedCart = localStorage.getItem('kotnex_cart')
    return storedCart ? JSON.parse(storedCart) : []
  } catch {
    try { localStorage.removeItem('kotnex_cart') } catch { /* Storage can be disabled by browser privacy settings. */ }
    return []
  }
}

function getStoredCoupon() {
  try {
    const storedCoupon = localStorage.getItem('kotnex_coupon')
    return storedCoupon ? JSON.parse(storedCoupon) : null
  } catch {
    try { localStorage.removeItem('kotnex_coupon') } catch { /* Storage can be disabled by browser privacy settings. */ }
    return null
  }
}

function persistCart(cart) {
  try { localStorage.setItem('kotnex_cart', JSON.stringify(cart)) } catch { /* Cart still works for the current session. */ }
}

function persistCoupon(coupon) {
  if (coupon) {
    try { localStorage.setItem('kotnex_coupon', JSON.stringify(coupon)) } catch { /* Coupon still works for the current session. */ }
  } else {
    try { localStorage.removeItem('kotnex_coupon') } catch { /* Storage can be disabled by browser privacy settings. */ }
  }
}

function getCartItemKey(item) {
  return [
    item.productId || item.id,
    item.variantId || item.selectedColor || item.color || 'default',
    item.selectedSize || item.size || 'Default',
  ].join('::')
}

export const useCartStore = create((set, get) => ({
  cart: getStoredCart(),
  appliedCoupon: getStoredCoupon(),

  addToCart: (product) =>
    set((state) => {
      const productKey = getCartItemKey(product)
      const existingItem = state.cart.find((item) => getCartItemKey(item) === productKey)
      const nextCart = existingItem
        ? state.cart.map((item) =>
            getCartItemKey(item) === productKey
              ? { ...item, quantity: item.quantity + (product.quantity || 1) }
              : item
          )
        : [...state.cart, { ...product, quantity: product.quantity || 1 }]

      persistCart(nextCart)
      persistCoupon(null)
      return { cart: nextCart, appliedCoupon: null }
    }),

  removeFromCart: (productId, size, variantId) =>
    set((state) => {
      const targetKey = [productId, variantId || 'default', size || 'Default'].join('::')
      const nextCart = state.cart.filter(
        (item) => getCartItemKey(item) !== targetKey
      )
      persistCart(nextCart)
      persistCoupon(null)
      return { cart: nextCart, appliedCoupon: null }
    }),

  updateQuantity: (productId, size, quantity, variantId) =>
    set((state) => {
      const targetKey = [productId, variantId || 'default', size || 'Default'].join('::')
      const nextCart = state.cart
        .map((item) =>
          getCartItemKey(item) === targetKey
            ? { ...item, quantity: Math.max(1, quantity) }
            : item
        )
      persistCart(nextCart)
      persistCoupon(null)
      return { cart: nextCart, appliedCoupon: null }
    }),

  clearCart: () => {
    persistCart([])
    persistCoupon(null)
    set({ cart: [], appliedCoupon: null })
  },

  setAppliedCoupon: (coupon) => {
    persistCoupon(coupon)
    set({ appliedCoupon: coupon })
  },

  getCartTotal: () => get().cart.reduce((total, item) => total + item.price * item.quantity, 0),
  getCartDiscount: () => get().appliedCoupon?.discount || 0,
  getCartCount: () => get().cart.reduce((count, item) => count + item.quantity, 0),
}))
