import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import Seo from '../components/Seo'
import { useProducts } from '../hooks/useProducts'

function normalise(value) {
  return String(value || '').trim().toLowerCase()
}

const categoryFilters = [
  { value: '', label: 'All categories' },
  { value: 'Jeans', label: 'Jeans' },
  { value: 'Shirts', label: 'Shirts' },
  { value: 'Cargo Pants', label: 'Cargo Pants' },
  { value: 'Linen Pants', label: 'Linen Pants' },
  { value: 'Trousers', label: 'Trousers' },
  { value: 'T-Shirts', label: 'T-Shirts' },
  { value: 'Shoes', label: 'Shoes' },
]

const sortOptions = [
  { value: '', label: 'Sort by' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A to Z' },
  { value: 'name-desc', label: 'Name: Z to A' },
]

function matchesCategory(product, selectedCategory) {
  if (!selectedCategory) return true
  const searchable = normalise(`${product.category} ${product.name} ${product.title}`).replace(/[^a-z0-9]+/g, ' ')
  const requested = normalise(selectedCategory).replace(/[^a-z0-9]+/g, ' ')
  return requested.split(' ').filter(Boolean).every((term) => searchable.includes(term))
}

function productVariantsForListing(product) {
  const variants = Array.isArray(product.variants) ? product.variants.filter((variant) => variant?.isActive !== false) : []
  if (!variants.length) return [product]

  return variants.map((variant, index) => {
    const variantId = variant._id || variant.id || variant.sku || variant.color || String(index)
    const stock = (variant.sizes || []).reduce((sum, size) => sum + Number(size.stock || 0), 0)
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
      stock,
      selectedColor: variant.color,
      colors: variant.color ? [variant.color] : product.colors,
      variants: [variant],
    }
  })
}

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { products, loading, error } = useProducts()
  const search = searchParams.get('search') || ''
  const gender = searchParams.get('gender') || ''
  const category = searchParams.get('category') || ''
  const sort = searchParams.get('sort') || ''
  const filteredProducts = useMemo(() => {
    const query = normalise(search)
    const matches = products.filter((product) => {
      const matchesSearch = !query || [product.name, product.title, product.category, product.gender, product.description]
        .some((value) => normalise(value).includes(query))
      const matchesGender = !gender || normalise(product.gender) === normalise(gender)
      return matchesSearch && matchesGender && matchesCategory(product, category)
    })
    return matches.flatMap(productVariantsForListing).sort((first, second) => {
      if (sort === 'price-asc') return Number(first.price || 0) - Number(second.price || 0)
      if (sort === 'price-desc') return Number(second.price || 0) - Number(first.price || 0)
      if (sort === 'name-asc') return String(first.name || '').localeCompare(String(second.name || ''))
      if (sort === 'name-desc') return String(second.name || '').localeCompare(String(first.name || ''))
      return 0
    })
  }, [products, search, gender, category, sort])

  function updateFilters(nextValues) {
    const next = new URLSearchParams(searchParams)
    Object.entries(nextValues).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    setSearchParams(next)
  }

  function clearFilters() {
    setSearchParams({})
  }

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-10 sm:px-6 lg:px-8">
      <Seo
        title="Shop All Products | KOTTNEX"
        description="Browse premium KOTTNEX fashion for men and women."
        keywords="KOTTNEX products, men clothing, women clothing, fashion store"
      />
      <div className="flex flex-col justify-between gap-5 border-b border-sand-200 pb-7 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand">KOTTNEX collection</p>
          <h1 className="mt-2 font-display text-4xl font-bold text-slate-950">Shop All Products</h1>
          <p className="mt-2 text-sm font-medium text-slate-600">Find your next everyday essential.</p>
        </div>
        <p className="text-sm font-bold text-slate-600">{filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}</p>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl border border-sand-200 bg-white p-3 sm:gap-3 sm:p-4">
        <select value={gender} onChange={(event) => updateFilters({ gender: event.target.value })} className="input-field min-w-0 px-2 text-xs sm:px-3 sm:text-sm" aria-label="Filter by gender">
          <option value="">All collections</option>
          <option value="Men">Men</option>
          <option value="Women">Women</option>
        </select>
        <select value={category} onChange={(event) => updateFilters({ category: event.target.value })} className="input-field min-w-0 px-2 text-xs sm:px-3 sm:text-sm" aria-label="Filter by category">
          {categoryFilters.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={sort} onChange={(event) => updateFilters({ sort: event.target.value })} className="input-field min-w-0 px-2 text-xs sm:px-3 sm:text-sm" aria-label="Sort products">
          {sortOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>

      {(search || gender || category || sort) && <div className="mt-4 flex items-center justify-between gap-3"><p className="text-sm font-medium text-slate-600">Showing filtered results{sort ? ` · ${sortOptions.find((item) => item.value === sort)?.label}` : ''}</p><button type="button" onClick={clearFilters} className="text-sm font-extrabold text-brand hover:underline">Clear filters</button></div>}

      {loading && <div className="panel mt-8 p-10 text-center text-sm font-semibold text-slate-600">Loading products...</div>}
      {!loading && error && <div className="mt-8 rounded-xl bg-red-50 p-6 text-sm font-semibold text-red-700" role="alert">{error}</div>}
      {!loading && !error && filteredProducts.length === 0 && <div className="panel mt-8 p-10 text-center"><h2 className="font-display text-2xl font-bold text-slate-950">No products found</h2><p className="mt-2 text-sm text-slate-600">Try changing your search or filters.</p><Link to="/products" className="btn-primary mt-5">View all products</Link></div>}
      {!loading && !error && filteredProducts.length > 0 && <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-5">{filteredProducts.map((product, index) => <ProductCard key={product.id} product={product} eager={index === 0} />)}</div>}
    </div>
  )
}
