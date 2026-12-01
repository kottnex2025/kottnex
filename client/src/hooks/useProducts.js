import { useEffect, useState } from 'react'
import { getWithRetry } from '../lib/api'

export function useProducts(enabled = true) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enabled) return undefined
    let active = true

    async function loadProducts() {
      try {
        const { data } = await getWithRetry('/products')
        if (active) {
          // Keep the storefront renderable when a deployment returns an error
          // object (or any non-list response) instead of the products array.
          setProducts(Array.isArray(data) ? data : [])
          setError(Array.isArray(data) ? '' : 'Unable to load products.')
        }
      } catch {
        if (active) {
          setProducts([])
          setError('Unable to load products.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadProducts()

    return () => {
      active = false
    }
  }, [enabled])

  return { products, loading, error }
}
