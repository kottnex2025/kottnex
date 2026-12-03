import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  FileDown,
  History,
  ImagePlus,
  LayoutDashboard,
  Mail,
  Package,
  PackageCheck,
  PackageOpen,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import Seo from '../components/Seo'
import { api, getErrorMessage, setApiToken, setApiUserEmail } from '../lib/api'

const emptyForm = {
  title: '',
  slug: '',
  description: '',
  category: '',
  gender: 'Men',
  brand: 'KOTTNEX',
  highlights: [''],
  fabric: '',
  fit: '',
  washCare: '',
  manufacturer: 'KOTTNEX Apparels Private Limited',
  hsnCode: '',
  pattern: '',
  sleeveType: '',
  neckType: '',
  occasion: '',
  countryOfOrigin: 'India',
  weight: '',
  freeShipping: false,
  estimatedDeliveryDays: '',
  returnAvailable: true,
  returnWindowDays: '10',
  metaTitle: '',
  metaDescription: '',
  thumbnail: '',
  status: 'Draft',
  visibility: 'Visible',
  lowStockThreshold: '5',
  saleStartDate: '',
  saleEndDate: '',
  collections: '',
  relatedProducts: '',
  couponEligible: true,
  excludeFromDiscounts: false,
  costPrice: '',
  images: [],
  cloudinaryImages: [],
  price: '',
  originalPrice: '',
  stock: '',
  sizes: '',
  colors: '',
  isFeatured: false,
  isNewArrival: false,
  isTrending: false,
  isActive: true,
}

const emptyVariant = {
  color: '',
  colorCode: '#000000',
  images: [],
  price: '',
  originalPrice: '',
  isActive: true,
  sizes: [
    { size: 'S', stock: '', sku: '' },
    { size: 'M', stock: '', sku: '' },
    { size: 'L', stock: '', sku: '' },
    { size: 'XL', stock: '', sku: '' },
    { size: 'XXL', stock: '', sku: '' },
    { size: 'XXXL', stock: '', sku: '' },
  ],
}

const statusOptions = ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out For Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded']
const paymentStatusOptions = ['All', 'Pending', 'Paid', 'Failed', 'Refunded']
const orderPaymentMethods = ['All', 'Cash on delivery', 'UPI / Cards', 'COD', 'UPI', 'Card']
const orderDateRanges = ['All', 'Today', 'Last 7 Days', 'Last 30 Days']
const pageSize = 8
const productStatusOptions = ['Draft', 'Published', 'Archived', 'Out Of Stock']
const visibilityOptions = ['Visible', 'Hidden', 'Members Only']
const minProductImages = 1
const defaultSettings = {
  banners: {
    hero: '',
    heroMobile: '',
    heroTitle: 'Explore shirts',
    heroSubtitle: 'Premium seasonal edits curated for KOTTNEX.',
    heroButtonText: 'Shop now',
    heroButtonLink: '/products',
    offer: '',
    offerTitle: 'New Season New You',
    offerSubtitle: 'Up to 40% Off',
    offerButtonText: 'Shop Collection',
    offerButtonLink: '/products',
    collection: '',
  },
  heroSlides: [
    { title: 'Explore shirts', subtitle: 'Premium seasonal edits curated for KOTTNEX.', buttonText: 'Shop shirts', buttonLink: '/products?gender=Men', images: ['', '', ''] },
    { title: 'Light layers', subtitle: 'Breathable wardrobe staples for elevated daily dressing.', buttonText: 'Shop women', buttonLink: '/products?gender=Women', images: ['', '', ''] },
    { title: 'Built for movement', subtitle: 'Sharp denim fits and versatile trousers for every plan.', buttonText: 'View denim', buttonLink: '/products', images: ['', '', ''] },
  ],
  categories: [
    { title: 'Jeans', href: '/products?category=Jeans', image: '' },
    { title: 'Shirts', href: '/products?category=Shirts', image: '' },
    { title: 'Trousers', href: '/products?category=Trousers', image: '' },
    { title: 'Shoes', href: '/products?category=Shoes', image: '' },
  ],
  homepage: { newArrivals: true, trending: true, bestSellers: true, collections: true },
  roles: { superAdmin: [], admin: [], staff: [] },
  coupons: [
    { code: 'KOTTNEX10', type: 'Percent', value: 10, minimumOrder: 999, isActive: true },
  ],
  shipping: {
    carrier: 'Manual',
    freeShippingAbove: 1499,
    defaultTrackingPrefix: '',
    codEnabled: true,
    prepaidEnabled: true,
  },
  notifications: [],
  cloudinaryImages: [],
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function splitTags(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function sortFilesByName(files) {
  return [...files].sort((first, second) =>
    first.name.localeCompare(second.name, undefined, { numeric: true, sensitivity: 'base' })
  )
}

function toForm(product) {
  const firstVariant = product.variants?.[0]
  return {
    title: product.title || product.name || '',
    slug: product.slug || '',
    description: product.description || '',
    category: product.category || '',
    gender: product.gender || 'Men',
    brand: product.brand || 'KOTTNEX',
    highlights: product.highlights?.length ? product.highlights : [''],
    fabric: product.fabric || '',
    fit: product.fit || '',
    washCare: product.washCare || '',
    manufacturer: product.manufacturer || 'KOTTNEX Apparels Private Limited',
    hsnCode: product.hsnCode || '',
    pattern: product.specifications?.pattern || '',
    sleeveType: product.specifications?.sleeveType || '',
    neckType: product.specifications?.neckType || '',
    occasion: product.specifications?.occasion || '',
    countryOfOrigin: product.specifications?.countryOfOrigin || 'India',
    weight: product.weight || '',
    freeShipping: Boolean(product.shippingInfo?.freeShipping),
    estimatedDeliveryDays: product.shippingInfo?.estimatedDeliveryDays || '',
    returnAvailable: product.returnPolicy?.returnAvailable ?? true,
    returnWindowDays: product.returnPolicy?.returnWindowDays || '10',
    metaTitle: product.seo?.metaTitle || '',
    metaDescription: product.seo?.metaDescription || '',
    thumbnail: product.thumbnail || product.image || product.images?.[0] || '',
    status: product.status || (product.isActive === false ? 'Draft' : 'Published'),
    visibility: product.visibility || 'Visible',
    lowStockThreshold: product.lowStockThreshold || '5',
    salePrice: product.sale?.salePrice || '',
    saleStartDate: product.sale?.startDate ? product.sale.startDate.slice(0, 10) : '',
    saleEndDate: product.sale?.endDate ? product.sale.endDate.slice(0, 10) : '',
    collections: (product.collections || []).join(', '),
    relatedProducts: (product.relatedProducts || []).join(', '),
    couponEligible: product.couponEligible ?? true,
    excludeFromDiscounts: product.excludeFromDiscounts ?? false,
    costPrice: product.costPrice || '',
    images: firstVariant?.images || product.images || (product.image ? [product.image] : []),
    cloudinaryImages: product.cloudinaryImages || [],
    price: firstVariant?.price ?? product.price ?? '',
    originalPrice: firstVariant?.originalPrice || product.originalPrice || product.oldPrice || '',
    stock: product.stock ?? '',
    sizes: (firstVariant?.sizes || product.sizes || []).map((item) => item.size || item).join(', '),
    colors: (product.colors || []).join(', '),
    isFeatured: Boolean(product.isFeatured || product.featured),
    isNewArrival: Boolean(product.isNewArrival),
    isTrending: Boolean(product.isTrending),
    isActive: product.isActive ?? true,
  }
}

function normalizeVariants(variants) {
  return variants.map((variant) => ({
    color: variant.color.trim(),
    colorCode: variant.colorCode || '#000000',
    images: variant.images,
    price: Number(variant.price),
    originalPrice: Number(variant.originalPrice || 0),
    isActive: variant.isActive ?? true,
    sizes: variant.sizes
      .filter((item) => String(item.size || '').trim())
      .map((item) => ({ size: String(item.size).trim(), stock: Number(item.stock || 0), sku: String(item.sku || '').trim() })),
  }))
}

function buildPayload(form, variants) {
  const normalizedVariants = normalizeVariants(variants)
  const activeImageUrls = new Set(normalizedVariants.flatMap((variant) => variant.images))
  return {
    title: form.title.trim(),
    slug: form.slug.trim(),
    description: form.description.trim(),
    category: form.category.trim() || form.gender,
    gender: form.gender,
    brand: form.brand.trim(),
    highlights: form.highlights.map((item) => item.trim()).filter(Boolean),
    fabric: form.fabric.trim(),
    fit: form.fit.trim(),
    washCare: form.washCare.trim(),
    manufacturer: form.manufacturer.trim(),
    hsnCode: form.hsnCode.trim(),
    specifications: {
      pattern: form.pattern.trim(),
      sleeveType: form.sleeveType.trim(),
      neckType: form.neckType.trim(),
      occasion: form.occasion.trim(),
      countryOfOrigin: form.countryOfOrigin.trim(),
    },
    tags: [],
    weight: Number(form.weight || 0),
    shippingInfo: {
      freeShipping: form.freeShipping,
      estimatedDeliveryDays: Number(form.estimatedDeliveryDays || 0),
    },
    returnPolicy: {
      returnAvailable: form.returnAvailable,
      returnWindowDays: Number(form.returnWindowDays || 0),
    },
    seo: {},
    thumbnail: form.thumbnail || normalizedVariants[0]?.images?.[0] || '',
    status: form.status,
    visibility: form.visibility,
    lowStockThreshold: Number(form.lowStockThreshold || 5),
    sale: { salePrice: 0 },
    collections: splitTags(form.collections),
    relatedProducts: splitTags(form.relatedProducts),
    crossSellProducts: [],
    couponEligible: form.couponEligible,
    excludeFromDiscounts: form.excludeFromDiscounts,
    costPrice: Number(form.costPrice || 0),
    variants: normalizedVariants,
    cloudinaryImages: (form.cloudinaryImages || []).filter((image) => image.publicId && (!image.url || activeImageUrls.has(image.url))),
    images: normalizedVariants[0]?.images || [],
    price: Number(normalizedVariants[0]?.price || 0),
    originalPrice: Number(normalizedVariants[0]?.originalPrice || 0),
    stock: normalizedVariants.reduce((total, variant) => total + variant.sizes.reduce((sum, item) => sum + item.stock, 0), 0),
    sizes: [...new Set(normalizedVariants.flatMap((variant) => variant.sizes.map((item) => item.size)))],
    colors: normalizedVariants.map((variant) => variant.color),
    isFeatured: form.isFeatured,
    isNewArrival: form.isNewArrival,
    isTrending: form.isTrending,
    isActive: form.isActive,
  }
}

function productId(product) {
  return product._id || product.id
}

function createEmptyVariant(overrides = {}) {
  return {
    ...emptyVariant,
    sizes: emptyVariant.sizes.map((item) => ({ ...item })),
    ...overrides,
  }
}

export default function Admin() {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const { user } = useUser()
  const [summary, setSummary] = useState(null)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [settings, setSettings] = useState(defaultSettings)
  const [globalSearch, setGlobalSearch] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [variants, setVariants] = useState([createEmptyVariant()])
  const [editingProduct, setEditingProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [uploadingSetting, setUploadingSetting] = useState('')
  // Keep temporary previews with their variant. A single shared list made an
  // in-progress upload appear in every variant card.
  const [uploadPreviews, setUploadPreviews] = useState({})
  const [uploadError, setUploadError] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [stockFilter, setStockFilter] = useState('all')
  const [customerSearch, setCustomerSearch] = useState('')
  const [orderDrafts, setOrderDrafts] = useState({})
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('All')
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('All')
  const [orderDateFilter, setOrderDateFilter] = useState('All')
  const [orderSort, setOrderSort] = useState({ field: 'createdAt', direction: 'desc' })
  const [orderPage, setOrderPage] = useState(1)
  const [selectedOrderIds, setSelectedOrderIds] = useState([])
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [activeSection, setActiveSection] = useState('dashboard')
  const productEditorRef = useRef(null)

  const email = user?.primaryEmailAddress?.emailAddress

  async function prepareAuth() {
    if (!isLoaded || !isSignedIn) {
      throw new Error('Please sign in again.')
    }
    const token = await getToken()
    if (!token) {
      throw new Error('Missing auth token.')
    }
    setApiToken(token)
        setApiUserEmail(user?.primaryEmailAddress?.emailAddress || '')
  }

  async function loadAdminData() {
    try {
      setLoading(true)
      setError('')
      await prepareAuth()
      const [summaryResponse, productsResponse, ordersResponse, customersResponse, settingsResponse] = await Promise.allSettled([
        api.get('/admin/summary'),
        api.get('/products'),
        api.get('/admin/orders'),
        api.get('/admin/customers'),
        api.get('/admin/settings'),
      ])

      if (summaryResponse.status === 'fulfilled') setSummary(summaryResponse.value.data)
      if (productsResponse.status === 'fulfilled') setProducts(productsResponse.value.data)
      if (ordersResponse.status === 'fulfilled') setOrders(ordersResponse.value.data)
      if (customersResponse.status === 'fulfilled') setCustomers(customersResponse.value.data)

      if (settingsResponse.status === 'fulfilled') {
        setSettings({ ...defaultSettings, ...settingsResponse.value.data })
      } else {
        const publicSettingsResponse = await api.get('/settings')
        setSettings({ ...defaultSettings, ...publicSettingsResponse.data })
      }

      const firstRejected = [summaryResponse, productsResponse, ordersResponse, customersResponse, settingsResponse]
        .find((response) => response.status === 'rejected')
      if (firstRejected) {
        setError(getErrorMessage(firstRejected.reason, 'Some admin data could not be loaded.'))
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load admin data.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isLoaded && isSignedIn && email) {
      loadAdminData()
    }
  }, [email, isLoaded, isSignedIn])

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    let list = products
    if (stockFilter === 'low') {
      list = list.filter((product) => Number(product.stock ?? 0) <= Number(product.lowStockThreshold || 5))
    }
    if (stockFilter === 'out') {
      list = list.filter((product) => Number(product.stock ?? 0) === 0)
    }
    if (!query) return list

    return list.filter((product) =>
      [product.title, product.name, product.category, product.gender, product.slug]
        .join(' ')
        .toLowerCase()
        .includes(query)
    )
  }, [products, searchTerm, stockFilter])

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase()
    if (!query) return customers
    return customers.filter((customer) => [customer.name, customer.email].join(' ').toLowerCase().includes(query))
  }, [customers, customerSearch])

  function formatMoney(value) {
    return `Rs. ${Math.round(Number(value || 0)).toLocaleString('en-IN')}`
  }

  function formatDateTime(value) {
    if (!value) return 'Not set'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Not set'
    return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  }

  function formatAddress(order = {}) {
    const address = order.shippingAddress || {}
    return [address.addressLine || address.address, address.city, address.state, address.postalCode || address.pinCode]
      .filter(Boolean)
      .join(', ')
  }

  function orderCustomerName(order = {}) {
    return order.customer?.name || order.shippingAddress?.fullName || order.customerName || 'Customer'
  }

  function orderCustomerPhone(order = {}) {
    return order.customer?.phone || order.shippingAddress?.phone || order.phone || 'No phone'
  }

  function orderCustomerEmail(order = {}) {
    return order.customer?.email || order.customerEmail || order.email || 'No email'
  }

  function getItemsCount(order = {}) {
    return (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 1), 0)
  }

  function getOrderStatusTone(status = '') {
    const tones = {
      Pending: 'bg-amber-50 text-amber-800 ring-amber-200',
      Confirmed: 'bg-sky-50 text-sky-800 ring-sky-200',
      Processing: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
      Packed: 'bg-violet-50 text-violet-800 ring-violet-200',
      Shipped: 'bg-blue-50 text-blue-800 ring-blue-200',
      'Out For Delivery': 'bg-cyan-50 text-cyan-800 ring-cyan-200',
      Delivered: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
      Cancelled: 'bg-red-50 text-red-700 ring-red-200',
      Returned: 'bg-orange-50 text-orange-800 ring-orange-200',
      Refunded: 'bg-slate-100 text-slate-700 ring-slate-200',
    }
    return tones[status] || 'bg-slate-100 text-slate-700 ring-slate-200'
  }

  function getPaymentTone(status = '') {
    if (status === 'Paid') return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    if (status === 'Failed') return 'bg-red-50 text-red-700 ring-red-200'
    if (status === 'Refunded') return 'bg-slate-100 text-slate-700 ring-slate-200'
    return 'bg-amber-50 text-amber-800 ring-amber-200'
  }

  const orderMetrics = useMemo(() => {
    const countStatus = (status) => orders.filter((order) => order.status === status).length
    return [
      { label: 'Total Orders', value: orders.length, trend: '+12.4%', Icon: ShoppingBag, tone: 'text-slate-900' },
      { label: 'Pending Orders', value: countStatus('Pending'), trend: '+4.8%', Icon: Clock, tone: 'text-amber-700' },
      { label: 'Processing Orders', value: countStatus('Processing'), trend: '+7.1%', Icon: PackageOpen, tone: 'text-indigo-700' },
      { label: 'Shipped Orders', value: countStatus('Shipped'), trend: '+9.6%', Icon: Truck, tone: 'text-blue-700' },
      { label: 'Delivered Orders', value: countStatus('Delivered'), trend: '+18.2%', Icon: PackageCheck, tone: 'text-emerald-700' },
      { label: 'Cancelled Orders', value: countStatus('Cancelled'), trend: '-2.3%', Icon: X, tone: 'text-red-700' },
      { label: 'Return Order', value: countStatus('Returned'), trend: 'Returned', Icon: RotateCcw, tone: 'text-orange-700' },
    ]
  }, [orders])

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase()
    const now = new Date()
    const filtered = orders.filter((order) => {
      const haystack = [order.id, orderCustomerName(order), orderCustomerPhone(order), orderCustomerEmail(order), order.paymentMethod, order.status]
        .join(' ')
        .toLowerCase()
      const createdAt = new Date(order.createdAt || 0)
      const days = (now - createdAt) / (1000 * 60 * 60 * 24)
      if (query && !haystack.includes(query)) return false
      if (orderStatusFilter !== 'All' && order.status !== orderStatusFilter) return false
      if (orderPaymentFilter !== 'All' && order.paymentStatus !== orderPaymentFilter && order.paymentMethod !== orderPaymentFilter) return false
      if (orderDateFilter === 'Today' && createdAt.toDateString() !== now.toDateString()) return false
      if (orderDateFilter === 'Last 7 Days' && days > 7) return false
      if (orderDateFilter === 'Last 30 Days' && days > 30) return false
      return true
    })

    return [...filtered].sort((first, second) => {
      const modifier = orderSort.direction === 'asc' ? 1 : -1
      const firstValue = orderSort.field === 'customer' ? orderCustomerName(first) : first[orderSort.field]
      const secondValue = orderSort.field === 'customer' ? orderCustomerName(second) : second[orderSort.field]
      if (orderSort.field === 'createdAt') return (new Date(firstValue || 0) - new Date(secondValue || 0)) * modifier
      if (orderSort.field === 'total') return (Number(firstValue || 0) - Number(secondValue || 0)) * modifier
      return String(firstValue || '').localeCompare(String(secondValue || '')) * modifier
    })
  }, [orders, orderDateFilter, orderPaymentFilter, orderSearch, orderSort, orderStatusFilter])

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const pagedOrders = filteredOrders.slice((orderPage - 1) * pageSize, orderPage * pageSize)

  useEffect(() => {
    setOrderPage(1)
  }, [orderSearch, orderStatusFilter, orderPaymentFilter, orderDateFilter])

  // The product editor only exists after switching to the Products section.
  // Scroll after React has rendered it; scrolling inside the click handler can
  // run too early and made Edit appear to do nothing on smaller screens.
  useEffect(() => {
    if (activeSection !== 'products' || !editingProduct) return undefined

    const frame = window.requestAnimationFrame(() => {
      productEditorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      productEditorRef.current?.querySelector('input[name="product-title"]')?.focus({ preventScroll: true })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [activeSection, editingProduct])

  function getOrderDraft(order) {
    return { ...order, ...(orderDrafts[order.id] || {}) }
  }

  const adminSections = [
    { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard, count: summary?.pendingOrders || 0 },
    { id: 'storefront', label: 'Storefront', Icon: Store, count: (summary?.notifications || []).length },
    { id: 'products', label: 'Products', Icon: Package, count: products.length },
    { id: 'orders', label: 'Orders', Icon: Truck, count: orders.length },
    { id: 'customers', label: 'Customers', Icon: Users, count: customers.length },
    { id: 'reviews', label: 'Reviews', Icon: Tag, count: 0 },
  ]

  function sortOrdersBy(field) {
    setOrderSort((current) => ({
      field,
      direction: current.field === field && current.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  function replaceOrder(nextOrder) {
    setOrders((current) => current.map((order) => (order.id === nextOrder.id ? nextOrder : order)))
    setSelectedOrder((current) => (current?.id === nextOrder.id ? nextOrder : current))
  }

  function downloadOrderExport(type) {
    const headers = ['Order ID', 'Customer', 'Phone', 'Date & Time', 'Items Count', 'Amount', 'Payment Method', 'Payment Status', 'Order Status']
    const rows = filteredOrders.map((order) => [
      order.id,
      orderCustomerName(order),
      orderCustomerPhone(order),
      formatDateTime(order.createdAt),
      getItemsCount(order),
      Number(order.total || 0),
      order.paymentMethod || 'Cash on delivery',
      order.paymentStatus || 'Pending',
      order.status || 'Pending',
    ])
    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: type === 'excel' ? 'application/vnd.ms-excel' : 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `kott Nex-orders.${type === 'excel' ? 'xls' : 'csv'}`.replace(' ', '-')
    link.click()
    URL.revokeObjectURL(url)
  }

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'title' && !editingProduct ? { slug: slugify(value) } : {}),
    }))
  }

  function startEdit(product) {
    setEditingProduct(product)
    setActiveSection('products')
    setForm(toForm(product))
    setVariants(
      product.variants?.length
        ? product.variants.map((variant) => ({
            color: variant.color || '',
            colorCode: variant.colorCode || '#000000',
            images: variant.images || [],
            price: variant.price ?? '',
            originalPrice: variant.originalPrice || '',
            isActive: variant.isActive ?? true,
            sizes: variant.sizes?.length ? variant.sizes : emptyVariant.sizes.map((item) => ({ ...item })),
          }))
        : [createEmptyVariant({ images: product.images || [] })]
    )
    setMessage('')
  }

  function resetForm() {
    setEditingProduct(null)
    setForm(emptyForm)
    setVariants([createEmptyVariant()])
    setUploadPreviews({})
    setUploadError('')
  }

  function updateVariant(index, field, value) {
    setVariants((current) => current.map((variant, variantIndex) => (variantIndex === index ? { ...variant, [field]: value } : variant)))
  }

  function duplicateVariant(index) {
    setVariants((current) => {
      const source = current[index]
      return [
        ...current,
        {
          ...source,
          color: `${source.color} Copy`,
          images: [...source.images],
          sizes: source.sizes.map((item) => ({ ...item })),
        },
      ]
    })
  }

  function updateHighlight(index, value) {
    setForm((current) => ({
      ...current,
      highlights: current.highlights.map((item, itemIndex) => (itemIndex === index ? value : item)),
    }))
  }

  function addHighlight() {
    setForm((current) => ({ ...current, highlights: [...current.highlights, ''] }))
  }

  function removeHighlight(index) {
    setForm((current) => ({
      ...current,
      highlights: current.highlights.length === 1 ? [''] : current.highlights.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  function updateVariantSize(variantIndex, sizeIndex, field, value) {
    setVariants((current) =>
      current.map((variant, currentVariantIndex) =>
        currentVariantIndex === variantIndex
          ? {
              ...variant,
              sizes: variant.sizes.map((item, currentSizeIndex) => (currentSizeIndex === sizeIndex ? { ...item, [field]: value } : item)),
            }
          : variant
      )
    )
  }

  function addVariant() {
    setVariants((current) => [...current, createEmptyVariant()])
  }

  function removeVariant(index) {
    setVariants((current) => (current.length === 1 ? current : current.filter((_, variantIndex) => variantIndex !== index)))
  }

  function removeImage(variantIndex, imageUrl) {
    setUploadError('')
    setVariants((current) =>
      current.map((variant, index) => (index === variantIndex ? { ...variant, images: variant.images.filter((image) => image !== imageUrl) } : variant))
    )
    setForm((current) => ({
      ...current,
      cloudinaryImages: (current.cloudinaryImages || []).filter((image) => image.url !== imageUrl),
      thumbnail: current.thumbnail === imageUrl ? '' : current.thumbnail,
    }))
  }

  function moveImage(variantIndex, imageIndex, direction) {
    setVariants((current) =>
      current.map((variant, index) => {
        if (index !== variantIndex) return variant
        const images = [...variant.images]
        const nextIndex = imageIndex + direction
        if (nextIndex < 0 || nextIndex >= images.length) return variant
        ;[images[imageIndex], images[nextIndex]] = [images[nextIndex], images[imageIndex]]
        if (variantIndex === 0) {
          setForm((currentForm) => ({ ...currentForm, thumbnail: images[0] || '' }))
        }
        return { ...variant, images }
      })
    )
  }

  function dropImage(variantIndex, fromIndex, toIndex) {
    if (fromIndex === toIndex) return
    setVariants((current) =>
      current.map((variant, index) => {
        if (index !== variantIndex) return variant
        const images = [...variant.images]
        const [movedImage] = images.splice(fromIndex, 1)
        images.splice(toIndex, 0, movedImage)
        if (variantIndex === 0) {
          setForm((currentForm) => ({ ...currentForm, thumbnail: images[0] || '' }))
        }
        return { ...variant, images }
      })
    )
  }

  function updateBanner(field, value) {
    setSettings((current) => ({
      ...current,
      banners: { ...current.banners, [field]: value },
    }))
  }

  function updateHomepage(field, value) {
    setSettings((current) => ({
      ...current,
      homepage: { ...current.homepage, [field]: value },
    }))
  }

  function updateRole(role, value) {
    setSettings((current) => ({
      ...current,
      roles: { ...(current.roles || defaultSettings.roles), [role]: splitTags(value) },
    }))
  }

  function updateShipping(field, value) {
    setSettings((current) => ({
      ...current,
      shipping: { ...(current.shipping || defaultSettings.shipping), [field]: value },
    }))
  }

  function updateCoupon(index, field, value) {
    setSettings((current) => ({
      ...current,
      coupons: (current.coupons || defaultSettings.coupons).map((coupon, couponIndex) =>
        couponIndex === index ? { ...coupon, [field]: value } : coupon
      ),
    }))
  }

  function addCoupon() {
    setSettings((current) => ({
      ...current,
      coupons: [...(current.coupons || []), { code: '', type: 'Percent', value: 0, minimumOrder: 0, isActive: true }],
    }))
  }

  function removeCoupon(index) {
    setSettings((current) => ({
      ...current,
      coupons: (current.coupons || []).filter((_, couponIndex) => couponIndex !== index),
    }))
  }

  function updateCategorySetting(index, field, value) {
    setSettings((current) => ({
      ...current,
      categories: (current.categories || defaultSettings.categories).map((category, categoryIndex) =>
        categoryIndex === index ? { ...category, [field]: value } : category
      ),
    }))
  }

  function updateHeroSlide(index, field, value) {
    setSettings((current) => ({
      ...current,
      heroSlides: (current.heroSlides || defaultSettings.heroSlides).map((slide, slideIndex) =>
        slideIndex === index ? { ...slide, [field]: value } : slide
      ),
    }))
  }

  function updateHeroSlideImage(slideIndex, imageIndex, value) {
    setSettings((current) => ({
      ...current,
      heroSlides: (current.heroSlides || defaultSettings.heroSlides).map((slide, currentSlideIndex) =>
        currentSlideIndex === slideIndex
          ? { ...slide, images: slide.images.map((image, currentImageIndex) => (currentImageIndex === imageIndex ? value : image)) }
          : slide
      ),
    }))
  }

  function getActiveStorefrontImageUrls(nextSettings) {
    return new Set([
      nextSettings.banners?.hero,
      nextSettings.banners?.heroMobile,
      nextSettings.banners?.offer,
      nextSettings.banners?.collection,
      ...(nextSettings.heroSlides || []).flatMap((slide) => slide.images || []),
      ...(nextSettings.categories || []).map((category) => category.image),
    ].filter(Boolean))
  }

  function pruneStorefrontImageMeta(nextSettings) {
    const activeUrls = getActiveStorefrontImageUrls(nextSettings)
    return {
      ...nextSettings,
      cloudinaryImages: (nextSettings.cloudinaryImages || []).filter((image) => image.publicId && (!image.url || activeUrls.has(image.url))),
    }
  }

  function rememberStorefrontImage(target, image) {
    setSettings((current) => {
      const next = {
        ...current,
        cloudinaryImages: [
          ...(current.cloudinaryImages || []).filter((item) => item.key !== target.key),
          {
            key: target.key,
            url: image.url,
            publicId: image.publicId,
            type: target.type,
            uploadType: target.uploadType,
          },
        ],
      }
      return pruneStorefrontImageMeta(next)
    })
  }

  function removeStorefrontImage(target) {
    setSettings((current) => {
      let next = current
      if (target.type === 'banner') {
        next = { ...current, banners: { ...current.banners, [target.field]: '' } }
      }
      if (target.type === 'category') {
        next = {
          ...current,
          categories: (current.categories || defaultSettings.categories).map((category, categoryIndex) =>
            categoryIndex === target.index ? { ...category, image: '' } : category
          ),
        }
      }
      if (target.type === 'hero') {
        next = {
          ...current,
          heroSlides: (current.heroSlides || defaultSettings.heroSlides).map((slide, currentSlideIndex) =>
            currentSlideIndex === target.slideIndex
              ? { ...slide, images: slide.images.map((image, currentImageIndex) => (currentImageIndex === target.imageIndex ? '' : image)) }
              : slide
          ),
        }
      }

      return pruneStorefrontImageMeta(next)
    })
  }

  async function uploadSettingImage(event, target) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingSetting(target.key)
    setError('')
    try {
      await prepareAuth()
      const uploadData = new FormData()
      uploadData.append('images', file)
      uploadData.append('type', target.uploadType)
      uploadData.append('category', target.category || '')
      uploadData.append('section', target.section || '')
      uploadData.append('slide', target.slide || '')
      uploadData.append('productSlug', target.folder || 'homepage')
      uploadData.append('color', target.key)
      const { data } = await api.post('/admin/uploads', uploadData)
      const image = data.images?.[0] || {}
      const url = image.url || ''
      if (target.type === 'banner') updateBanner(target.field, url)
      if (target.type === 'category') updateCategorySetting(target.index, 'image', url)
      if (target.type === 'hero') updateHeroSlideImage(target.slideIndex, target.imageIndex, url)
      if (image.publicId) rememberStorefrontImage(target, image)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to upload image.'))
    } finally {
      setUploadingSetting('')
      event.target.value = ''
    }
  }

  async function saveSettings() {
    try {
      await prepareAuth()
      const { data } = await api.put('/admin/settings', pruneStorefrontImageMeta(settings))
      setSettings({ ...defaultSettings, ...data })
      setMessage('Homepage and banner settings saved.')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to save settings.'))
    }
  }

  async function handleImageUpload(event, variantIndex) {
    setUploadError('')

    const category = form.category.trim() || form.gender || 'Unisex'

    const selectedFiles = sortFilesByName(Array.from(event.target.files || []))
    const files = selectedFiles

    if (!files.length) return

    const previews = files.map((file) => ({
      id: `${file.name}-${file.lastModified}-${file.size}`,
      url: URL.createObjectURL(file),
      name: file.name,
      status: 'uploading',
    }))

    setUploadingImages(true)
    setError('')
    setMessage('')
    setUploadPreviews((current) => ({ ...current, [variantIndex]: previews }))

    try {
      await prepareAuth()
      const uploadData = new FormData()
      files.forEach((file) => uploadData.append('images', file))
      uploadData.append('type', 'product')
      uploadData.append('category', category)
      uploadData.append('productSlug', form.slug || form.title)
      uploadData.append('color', variants[variantIndex]?.color || `variant-${variantIndex + 1}`)

      const { data } = await api.post('/admin/uploads', uploadData)

      const uploadedUrls = data.images.map((image) => image.url)
      const firstVariantFirstImage = variantIndex === 0 ? [...(variants[0]?.images || []), ...uploadedUrls][0] || '' : ''
      setVariants((current) =>
        current.map((variant, index) =>
          index === variantIndex ? { ...variant, images: [...variant.images, ...uploadedUrls] } : variant
        )
      )
      setForm((current) => ({
        ...current,
        thumbnail: variantIndex === 0 ? firstVariantFirstImage || current.thumbnail : current.thumbnail,
        cloudinaryImages: [
          ...(current.cloudinaryImages || []),
          ...data.images.map((image) => ({
            url: image.url,
            publicId: image.publicId,
            category,
            color: variants[variantIndex]?.color || `variant-${variantIndex + 1}`,
          })),
        ],
      }))
      setMessage('Images uploaded successfully.')
      previews.forEach((preview) => URL.revokeObjectURL(preview.url))
      setUploadPreviews((current) => {
        const next = { ...current }
        delete next[variantIndex]
        return next
      })
    } catch (requestError) {
      const uploadError = getErrorMessage(requestError, 'Unable to upload images.')
      setError(uploadError)
      setUploadError(uploadError)
      setUploadPreviews((current) => ({
        ...current,
        [variantIndex]: (current[variantIndex] || []).map((preview) => ({
          ...preview,
          status: 'failed',
          error: uploadError,
        })),
      }))
    } finally {
      setUploadingImages(false)
      event.target.value = ''
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      await prepareAuth()
      const payload = buildPayload(form, variants)

      if (payload.variants.some((variant) => !variant.color || Number(variant.price) <= 0 || Number(variant.originalPrice) <= 0 || variant.images.length < minProductImages || !variant.sizes.length)) {
        setError(`Each variant needs color, selling price, MRP, at least ${minProductImages} image, and sizes stock.`)
        return
      }

      if (Number(payload.costPrice) <= 0) {
        setError('Cost price is required.')
        return
      }

      if (editingProduct) {
        await api.put(`/products/${productId(editingProduct)}`, payload)
        setMessage('Product updated successfully.')
      } else {
        await api.post('/products', payload)
        setMessage('Product added successfully.')
      }

      resetForm()
      await loadAdminData()
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to save product.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(product) {
    const confirmed = window.confirm(`Delete "${product.title || product.name}" from catalog?`)
    if (!confirmed) return

    try {
      await prepareAuth()
      await api.delete(`/products/${productId(product)}`)
      setMessage('Product deleted successfully.')
      await loadAdminData()
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to delete product.'))
    }
  }

  function updateOrderStatus(orderId, status) {
    updateOrderDetails(orderId, 'status', status)
    setMessage('Status selected. Click Save Details to publish the update.')
  }

  async function updateOrderDetails(orderId, field, value) {
    setOrderDrafts((current) => ({
      ...current,
      [orderId]: { ...(current[orderId] || {}), [field]: value },
    }))
  }

  async function saveOrderDetails(orderId) {
    const currentOrder = orders.find((order) => order.id === orderId)
    if (!currentOrder) return
    const nextOrder = getOrderDraft(currentOrder)
    try {
      await prepareAuth()
      const { data } = await api.put(`/admin/orders/${orderId}`, {
        status: nextOrder.status,
        paymentStatus: nextOrder.paymentStatus,
        fulfillmentStatus: nextOrder.fulfillmentStatus,
        trackingNumber: nextOrder.trackingNumber,
        courier: nextOrder.courier,
        deliveryDate: nextOrder.deliveryDate,
        transactionId: nextOrder.transactionId,
        returnStatus: nextOrder.returnStatus,
        refundStatus: nextOrder.refundStatus,
        internalNotes: nextOrder.internalNotes ?? nextOrder.adminNote,
      })
      replaceOrder(data)
      setOrderDrafts((current) => {
        const next = { ...current }
        delete next[orderId]
        return next
      })
      setMessage('Order details saved.')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to update order details.'))
    }
  }

  function toggleOrderSelection(orderId) {
    setSelectedOrderIds((current) => current.includes(orderId) ? current.filter((id) => id !== orderId) : [...current, orderId])
  }

  function toggleAllPagedOrders() {
    const pageIds = pagedOrders.map((order) => order.id)
    setSelectedOrderIds((current) => pageIds.every((id) => current.includes(id)) ? current.filter((id) => !pageIds.includes(id)) : [...new Set([...current, ...pageIds])])
  }

  async function bulkUpdateOrders(status) {
    if (!selectedOrderIds.length) {
      setError('Select at least one order.')
      return
    }
    try {
      await prepareAuth()
      const { data } = await api.put('/admin/orders/bulk', { ids: selectedOrderIds, status })
      setOrders((current) => current.map((order) => data.find((item) => item.id === order.id) || order))
      setSelectedOrder((current) => data.find((item) => item.id === current?.id) || current)
      setSelectedOrderIds([])
      setMessage('Selected orders updated.')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to update selected orders.'))
    }
  }

  async function deleteOrder(orderId) {
    try {
      await prepareAuth()
      await api.delete(`/admin/orders/${orderId}`)
      setOrders((current) => current.filter((order) => order.id !== orderId))
      setSelectedOrder(null)
      setMessage('Order deleted successfully.')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to delete order.'))
    }
  }

  async function openInvoice(orderId) {
    const invoiceWindow = window.open('about:blank', '_blank')

    try {
      await prepareAuth()
      const { data } = await api.get(`/admin/orders/${orderId}/invoice`, { responseType: 'blob' })
      const invoiceUrl = URL.createObjectURL(data)

      if (invoiceWindow) {
        invoiceWindow.location.href = invoiceUrl
      } else {
        window.location.href = invoiceUrl
      }

      window.setTimeout(() => URL.revokeObjectURL(invoiceUrl), 60000)
    } catch (requestError) {
      invoiceWindow?.close()
      setError(getErrorMessage(requestError, 'Unable to open invoice. Please sign in again.'))
    }
  }
  async function runGlobalSearch(value) {
    setGlobalSearch(value)
    if (!value.trim()) {
      setSearchResults(null)
      return
    }
    await prepareAuth()
    const { data } = await api.get(`/admin/search?q=${encodeURIComponent(value)}`)
    setSearchResults(data)
  }

  async function exportCsv(type) {
    await prepareAuth()
    const { data } = await api.get(`/admin/exports/${type}`, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    link.href = url
    link.download = `${type}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <Seo
        title="Admin Panel | KOTTNEX"
        description="Manage KOTTNEX products, orders, stock, and catalog highlights from one admin dashboard."
        keywords="KOTTNEX admin, product management, ecommerce dashboard"
      />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-brand">Admin workspace</p>
            <h1 className="mt-3 font-display text-4xl font-bold text-slate-950 sm:text-5xl">Catalog control panel</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
              Manage products, inventory, featured collections, and customer order progress.
            </p>
          </div>
          <button type="button" onClick={loadAdminData} className="btn-secondary gap-2">
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        <div className="mb-6 rounded-2xl border border-sand-200 bg-white p-4 shadow-soft">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
            <input className="input-field" placeholder="Global search products, orders, customers" value={globalSearch} onChange={(event) => runGlobalSearch(event.target.value)} />
            <button type="button" onClick={() => exportCsv('products')} className="btn-secondary">Products CSV</button>
            <button type="button" onClick={() => exportCsv('orders')} className="btn-secondary">Orders CSV</button>
            <button type="button" onClick={() => exportCsv('customers')} className="btn-secondary">Customers CSV</button>
          </div>
          {searchResults && (
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <p><b>Products:</b> {searchResults.products.length}</p>
              <p><b>Orders:</b> {searchResults.orders.length}</p>
              <p><b>Customers:</b> {searchResults.customers.length}</p>
            </div>
          )}
        </div>

        {error && <div className="mb-6 rounded-2xl border border-red-100 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">{error}</div>}
        {message && <div className="mb-6 rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">{message}</div>}

        {loading ? (
          <div className="panel p-10 text-center">
            <p className="text-sm font-semibold text-slate-600">Loading admin data...</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="sticky top-3 z-20 rounded-2xl border border-sand-200 bg-white/95 p-3 shadow-soft backdrop-blur">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="px-2">
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Control menu</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">{email}</p>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {adminSections.map(({ id, label, Icon, count }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveSection(id)}
                      className={`flex min-w-max items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-bold transition ${
                        activeSection === id ? 'bg-slate-950 text-white shadow-soft' : 'text-slate-700 hover:bg-sand-50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon size={17} />
                        {label}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${activeSection === id ? 'bg-white/15 text-white' : 'bg-sand-100 text-slate-500'}`}>{count}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-8">
            {activeSection === 'dashboard' && (
              <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Products', summary?.productCount || 0, Package],
                ['Orders', summary?.orderCount || 0, Truck],
                ['Pending', summary?.pendingOrders || 0, LayoutDashboard],
                ['Users', summary?.userCount || 0, Check],
                ['Return Order', summary?.returnRequests || 0, RotateCcw],
                ['Inventory', `Rs. ${Math.round(summary?.inventoryValue || 0)}`, Package],
                ['Low Stock', summary?.lowStockCount || 0, Package],
                ['Conversion', `${summary?.conversionRate || 0}%`, LayoutDashboard],
              ].map(([label, value, Icon]) => (
                <div key={label} className="rounded-2xl border border-sand-200 bg-white px-5 py-5 shadow-soft">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">{label}</p>
                    <Icon size={18} className="text-brand" />
                  </div>
                  <p className="mt-3 font-display text-3xl font-bold text-slate-950">{value}</p>
                </div>
              ))}
            </section>

            {summary?.lowStockProducts?.length > 0 && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                <p className="font-bold">Low stock alerts</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.lowStockProducts.map((item) => (
                    <span key={item.id}>{item.title}: {item.stock}/{item.threshold}</span>
                  ))}
                </div>
              </section>
            )}
            {summary?.returnedOrders?.length > 0 && (
              <section className="rounded-2xl border border-orange-200 bg-orange-50 p-5 text-sm text-orange-900">
                <p className="font-bold">Return Order</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.returnedOrders.slice(0, 6).map((order) => (
                    <span key={order.id}>{order.id}: {orderCustomerName(order)} / {formatMoney(order.total)}</span>
                  ))}
                </div>
              </section>
            )}
            <section className="grid gap-6 lg:grid-cols-3">
              <div className="panel p-5">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Daily sales</p>
                <div className="mt-4 space-y-3">
                  {(summary?.dailySales || []).slice(-5).map((item) => (
                    <div key={item.date} className="flex items-center justify-between rounded-xl bg-sand-50 px-4 py-3 text-sm">
                      <span className="font-semibold text-slate-600">{item.date}</span>
                      <span className="font-bold text-slate-950">Rs. {Math.round(item.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel p-5">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Monthly revenue</p>
                <div className="mt-4 space-y-3">
                  {(summary?.monthlyRevenue || []).slice(-5).map((item) => (
                    <div key={item.month} className="flex items-center justify-between rounded-xl bg-sand-50 px-4 py-3 text-sm">
                      <span className="font-semibold text-slate-600">{item.month}</span>
                      <span className="font-bold text-slate-950">Rs. {Math.round(item.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel p-5">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Top products</p>
                <div className="mt-4 space-y-3">
                  {(summary?.topProducts || []).slice(0, 5).map((item, index) => (
                    <div key={`${item.title}-${index}`} className="rounded-xl bg-sand-50 px-4 py-3 text-sm">
                      <p className="font-bold text-slate-950">{item.title}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500">{item.orders} orders / Rs. {Math.round(item.revenue || 0)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
              </>
            )}

            {activeSection === 'storefront' && (
            <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="panel p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Storefront</p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">Banner and section control</h2>
                  </div>
                  <button type="button" onClick={saveSettings} className="btn-secondary px-4 py-2 text-sm">Save</button>
                </div>
                <div className="mt-5 space-y-4">
                  {(settings.heroSlides || defaultSettings.heroSlides).map((slide, slideIndex) => (
                    <div key={slideIndex} className="rounded-2xl border border-sand-200 bg-white p-4">
                      <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Hero slide {slideIndex + 1}</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input className="input-field" placeholder="Slide title" value={slide.title || ''} onChange={(event) => updateHeroSlide(slideIndex, 'title', event.target.value)} />
                        <input className="input-field" placeholder="Button link" value={slide.buttonLink || ''} onChange={(event) => updateHeroSlide(slideIndex, 'buttonLink', event.target.value)} />
                        <input className="input-field" placeholder="Subtitle" value={slide.subtitle || ''} onChange={(event) => updateHeroSlide(slideIndex, 'subtitle', event.target.value)} />
                        <input className="input-field" placeholder="Button text" value={slide.buttonText || ''} onChange={(event) => updateHeroSlide(slideIndex, 'buttonText', event.target.value)} />
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        {slide.images.map((image, imageIndex) => (
                          <label key={imageIndex} className="cursor-pointer rounded-xl border border-dashed border-sand-300 bg-sand-50 p-3 text-center">
                            {image ? (
                              <div className="relative mb-2">
                                <img src={image} alt="" className="h-24 w-full rounded-lg object-cover" />
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.preventDefault()
                                    event.stopPropagation()
                                    removeStorefrontImage({ type: 'hero', slideIndex, imageIndex, key: `hero-${slideIndex}-${imageIndex}` })
                                  }}
                                  className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-700 shadow-soft"
                                  aria-label="Remove hero image"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ) : <span className="mb-2 flex h-24 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-500">Image {imageIndex + 1}</span>}
                            <span className="text-xs font-bold text-slate-700">{uploadingSetting === `hero-${slideIndex}-${imageIndex}` ? 'Uploading...' : 'Upload image'}</span>
                            <input type="file" accept="image/*" className="hidden" onChange={(event) => uploadSettingImage(event, { type: 'hero', uploadType: 'hero', slideIndex, imageIndex, key: `hero-${slideIndex}-${imageIndex}`, slide: `slide-${slideIndex + 1}`, folder: `hero-slide-${slideIndex + 1}` })} />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <label className="cursor-pointer rounded-2xl border border-dashed border-sand-300 bg-sand-50 p-4 text-center">
                    {settings.banners?.offer ? (
                      <div className="relative mb-2">
                        <img src={settings.banners.offer} alt="" className="h-28 w-full rounded-xl object-cover" />
                        <button
                          type="button"
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            removeStorefrontImage({ type: 'banner', field: 'offer', key: 'offer' })
                          }}
                          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-700 shadow-soft"
                          aria-label="Remove offer image"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ) : null}
                    <span className="text-sm font-bold text-slate-700">{uploadingSetting === 'offer' ? 'Uploading...' : 'Upload offer image'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(event) => uploadSettingImage(event, { type: 'banner', uploadType: 'offer', field: 'offer', key: 'offer', folder: 'offer-banner' })} />
                  </label>
                  <input className="input-field" placeholder="Offer title" value={settings.banners?.offerTitle || ''} onChange={(event) => updateBanner('offerTitle', event.target.value)} />
                  <input className="input-field" placeholder="Offer subtitle" value={settings.banners?.offerSubtitle || ''} onChange={(event) => updateBanner('offerSubtitle', event.target.value)} />
                  <input className="input-field" placeholder="Offer button link" value={settings.banners?.offerButtonLink || ''} onChange={(event) => updateBanner('offerButtonLink', event.target.value)} />
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['newArrivals', 'New Arrivals'],
                    ['trending', 'Trending'],
                    ['bestSellers', 'Best Sellers'],
                    ['collections', 'Collections'],
                  ].map(([field, label]) => (
                    <label key={field} className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                      <input type="checkbox" checked={settings.homepage?.[field] ?? true} onChange={(event) => updateHomepage(field, event.target.checked)} className="h-4 w-4 accent-brand" />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {(settings.categories || defaultSettings.categories).map((category, index) => (
                    <div key={index} className="rounded-2xl border border-sand-200 bg-white p-4">
                      <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Category {index + 1}</p>
                      <div className="grid gap-2">
                        <input className="input-field" placeholder="Category title" value={category.title || ''} onChange={(event) => updateCategorySetting(index, 'title', event.target.value)} />
                        <input className="input-field" placeholder="Category link" value={category.href || ''} onChange={(event) => updateCategorySetting(index, 'href', event.target.value)} />
                        <label className="cursor-pointer rounded-xl border border-dashed border-sand-300 bg-sand-50 p-3 text-center">
                          {category.image ? (
                            <div className="relative mb-2">
                              <img src={category.image} alt="" className="h-24 w-full rounded-lg object-cover" />
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.preventDefault()
                                  event.stopPropagation()
                                  removeStorefrontImage({ type: 'category', index, key: `category-${index}` })
                                }}
                                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-700 shadow-soft"
                                aria-label="Remove category image"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : null}
                          <span className="text-xs font-bold text-slate-700">{uploadingSetting === `category-${index}` ? 'Uploading...' : 'Upload category image'}</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(event) => uploadSettingImage(event, { type: 'category', uploadType: 'category', index, key: `category-${index}`, category: category.title, folder: `category-${category.title || index + 1}` })} />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
              <div className="panel p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Coupons</p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">Discount manager</h2>
                  </div>
                  <button type="button" onClick={addCoupon} className="btn-secondary px-3 py-2 text-xs">Add</button>
                </div>
                <div className="mt-5 space-y-3">
                  {(settings.coupons || []).map((coupon, index) => (
                    <div key={index} className="rounded-2xl border border-sand-200 bg-white p-4">
                      <div className="grid gap-2">
                        <input className="input-field" placeholder="Coupon code" value={coupon.code || ''} onChange={(event) => updateCoupon(index, 'code', event.target.value.toUpperCase())} />
                        <div className="grid grid-cols-2 gap-2">
                          <select className="input-field" value={coupon.type || 'Percent'} onChange={(event) => updateCoupon(index, 'type', event.target.value)}>
                            <option>Percent</option>
                            <option>Flat</option>
                          </select>
                          <input className="input-field" type="number" min="0" placeholder="Value" value={coupon.value || ''} onChange={(event) => updateCoupon(index, 'value', Number(event.target.value || 0))} />
                        </div>
                        <input className="input-field" type="number" min="0" placeholder="Minimum order" value={coupon.minimumOrder || ''} onChange={(event) => updateCoupon(index, 'minimumOrder', Number(event.target.value || 0))} />
                        <div className="flex items-center justify-between gap-3">
                          <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                            <input type="checkbox" checked={coupon.isActive ?? true} onChange={(event) => updateCoupon(index, 'isActive', event.target.checked)} className="h-4 w-4 accent-brand" />
                            Active
                          </label>
                          <button type="button" onClick={() => removeCoupon(index)} className="text-xs font-bold text-red-600">Remove</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel p-5 sm:p-7">
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Shipping</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">Delivery controls</h2>
                <div className="mt-5 grid gap-3">
                  <input className="input-field" placeholder="Default courier" value={settings.shipping?.carrier || ''} onChange={(event) => updateShipping('carrier', event.target.value)} />
                  <input className="input-field" placeholder="Tracking prefix" value={settings.shipping?.defaultTrackingPrefix || ''} onChange={(event) => updateShipping('defaultTrackingPrefix', event.target.value)} />
                  <input className="input-field" type="number" min="0" placeholder="Free shipping above" value={settings.shipping?.freeShippingAbove || ''} onChange={(event) => updateShipping('freeShippingAbove', Number(event.target.value || 0))} />
                  <label className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                    <input type="checkbox" checked={settings.shipping?.codEnabled ?? true} onChange={(event) => updateShipping('codEnabled', event.target.checked)} className="h-4 w-4 accent-brand" />
                    COD Enabled
                  </label>
                  <label className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                    <input type="checkbox" checked={settings.shipping?.prepaidEnabled ?? true} onChange={(event) => updateShipping('prepaidEnabled', event.target.checked)} className="h-4 w-4 accent-brand" />
                    Prepaid Enabled
                  </label>
                </div>
              </div>

              <div className="panel p-5 sm:p-7">
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Roles</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">Access control</h2>
                <div className="mt-5 grid gap-3">
                  {['superAdmin', 'admin', 'staff'].map((role) => (
                    <input key={role} className="input-field" placeholder={`${role} emails, comma separated`} value={(settings.roles?.[role] || []).join(', ')} onChange={(event) => updateRole(role, event.target.value)} />
                  ))}
                </div>
              </div>

              <div className="panel p-5 sm:p-7">
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Notifications</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">Action queue</h2>
                <div className="mt-5 space-y-3">
                  {(summary?.notifications || []).length === 0 ? (
                    <p className="rounded-2xl bg-sand-50 px-4 py-3 text-sm text-slate-600">No urgent alerts.</p>
                  ) : (
                    summary.notifications.slice(0, 6).map((notification, index) => (
                      <div key={`${notification.type}-${index}`} className="rounded-2xl border border-sand-200 bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">{notification.type}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{notification.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
              </div>
            </section>
            )}

            {activeSection === 'products' && (
            <section className="grid gap-8 xl:grid-cols-[0.86fr_1.14fr]">
              <form ref={productEditorRef} onSubmit={handleSubmit} className="panel p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">{editingProduct ? 'Edit product' : 'New product'}</p>
                    <h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Product details</h2>
                  </div>
                  {editingProduct && (
                    <button type="button" onClick={resetForm} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-700">
                      <X size={17} />
                    </button>
                  )}
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <input name="product-title" className="input-field sm:col-span-2" placeholder="Product title" value={form.title} onChange={(event) => updateField('title', event.target.value)} required />
                  <input className="input-field sm:col-span-2" placeholder="Slug, optional" value={form.slug} onChange={(event) => updateField('slug', event.target.value)} />
                  <textarea className="input-field min-h-[8rem] sm:col-span-2" placeholder="Description (optional)" value={form.description} onChange={(event) => updateField('description', event.target.value)} />
                  <select className="input-field sm:col-span-2" value={form.gender} onChange={(event) => updateField('gender', event.target.value)} required>
                    <option>Men</option>
                    <option>Women</option>
                    <option>Unisex</option>
                  </select>
                  <select className="input-field" value={form.status} onChange={(event) => updateField('status', event.target.value)}>
                    {productStatusOptions.map((option) => <option key={option}>{option}</option>)}
                  </select>
                  <select className="input-field" value={form.visibility} onChange={(event) => updateField('visibility', event.target.value)}>
                    {visibilityOptions.map((option) => <option key={option}>{option}</option>)}
                  </select>
                  <input className="input-field" placeholder="Brand" value={form.brand} onChange={(event) => updateField('brand', event.target.value)} required />
                  <input className="input-field" placeholder="Weight in kg" type="number" min="0" step="0.01" value={form.weight} onChange={(event) => updateField('weight', event.target.value)} required />
                  <input className="input-field" placeholder="Low stock threshold" type="number" min="0" value={form.lowStockThreshold} onChange={(event) => updateField('lowStockThreshold', event.target.value)} />
                  <input className="input-field" placeholder="Cost Price *" type="number" min="0" value={form.costPrice} onChange={(event) => updateField('costPrice', event.target.value)} required />
                  <input className="input-field" placeholder="Collections (optional): Summer, Best Sellers" value={form.collections} onChange={(event) => updateField('collections', event.target.value)} />
                  <input className="input-field" placeholder="Related Product Serial Numbers" value={form.relatedProducts} onChange={(event) => updateField('relatedProducts', event.target.value)} />
                  <input className="input-field" placeholder="Fabric (optional): Premium Cotton" value={form.fabric} onChange={(event) => updateField('fabric', event.target.value)} />
                  <input className="input-field" placeholder="Fit (optional): Oversized" value={form.fit} onChange={(event) => updateField('fit', event.target.value)} />
                  <input className="input-field sm:col-span-2" placeholder="Wash Care (optional)" value={form.washCare} onChange={(event) => updateField('washCare', event.target.value)} />
                  <input className="input-field sm:col-span-2" placeholder="Manufacturer" value={form.manufacturer} onChange={(event) => updateField('manufacturer', event.target.value)} />
                  <input className="input-field" placeholder="HSN Code (for GST invoice)" value={form.hsnCode} onChange={(event) => updateField('hsnCode', event.target.value)} />

                  <div className="rounded-2xl border border-sand-200 bg-white p-4 sm:col-span-2">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="font-bold text-slate-950">Product Highlights (optional)</p>
                      <button type="button" onClick={addHighlight} className="btn-secondary px-3 py-2 text-xs">Add</button>
                    </div>
                    <div className="space-y-2">
                      {form.highlights.map((highlight, index) => (
                        <div key={index} className="grid grid-cols-[1fr_2.5rem] gap-2">
                          <input className="input-field" placeholder="Premium Cotton" value={highlight} onChange={(event) => updateHighlight(index, event.target.value)} />
                          <button type="button" onClick={() => removeHighlight(index)} className="rounded-xl border border-red-100 bg-red-50 text-red-600">X</button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 rounded-2xl border border-sand-200 bg-white p-4 sm:col-span-2 sm:grid-cols-2">
                    <p className="font-bold text-slate-950 sm:col-span-2">Specifications (optional)</p>
                    <input className="input-field" placeholder="Pattern" value={form.pattern} onChange={(event) => updateField('pattern', event.target.value)} />
                    <input className="input-field" placeholder="Sleeve Type" value={form.sleeveType} onChange={(event) => updateField('sleeveType', event.target.value)} />
                    <input className="input-field" placeholder="Neck Type" value={form.neckType} onChange={(event) => updateField('neckType', event.target.value)} />
                    <input className="input-field" placeholder="Occasion" value={form.occasion} onChange={(event) => updateField('occasion', event.target.value)} />
                    <input className="input-field sm:col-span-2" placeholder="Country Of Origin" value={form.countryOfOrigin} onChange={(event) => updateField('countryOfOrigin', event.target.value)} />
                  </div>

                  <input className="input-field" placeholder="Delivery Days" type="number" min="0" value={form.estimatedDeliveryDays} onChange={(event) => updateField('estimatedDeliveryDays', event.target.value)} />
                  <input className="input-field" placeholder="Return Window Days" type="number" min="0" value={form.returnWindowDays} onChange={(event) => updateField('returnWindowDays', event.target.value)} />
                  <label className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                    <input type="checkbox" checked={form.freeShipping} onChange={(event) => updateField('freeShipping', event.target.checked)} className="h-4 w-4 accent-brand" />
                    Free Shipping
                  </label>
                  <label className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                    <input type="checkbox" checked={form.returnAvailable} onChange={(event) => updateField('returnAvailable', event.target.checked)} className="h-4 w-4 accent-brand" />
                    Return Available
                  </label>
                  <div className="space-y-5 sm:col-span-2">
                    {variants.map((variant, variantIndex) => (
                      <div key={variantIndex} className="rounded-2xl border border-sand-200 bg-white p-4">
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <p className="font-display text-xl font-bold text-slate-950">Variant {variantIndex + 1}</p>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => duplicateVariant(variantIndex)} className="rounded-full border border-sand-300 px-3 py-2 text-xs font-bold text-slate-700">Duplicate</button>
                            {variants.length > 1 && (
                              <button type="button" onClick={() => removeVariant(variantIndex)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-red-100 bg-red-50 text-red-600">
                                <X size={15} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <input className="input-field" placeholder="Color name: Black" value={variant.color} onChange={(event) => updateVariant(variantIndex, 'color', event.target.value)} required />
                          <input className="input-field" type="color" value={variant.colorCode} onChange={(event) => updateVariant(variantIndex, 'colorCode', event.target.value)} />
                          <input className="input-field" placeholder="Selling Price *" type="number" min="0" value={variant.price} onChange={(event) => updateVariant(variantIndex, 'price', event.target.value)} required />
                          <input className="input-field" placeholder="MRP *" type="number" min="0" value={variant.originalPrice} onChange={(event) => updateVariant(variantIndex, 'originalPrice', event.target.value)} required />
                          <label className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                            <input type="checkbox" checked={variant.isActive} onChange={(event) => updateVariant(variantIndex, 'isActive', event.target.checked)} className="h-4 w-4 accent-brand" />
                            Variant Active
                          </label>
                        </div>

                        <div className="mt-4 overflow-hidden rounded-2xl border border-sand-200">
                          <div className="grid grid-cols-[1fr_1fr_1fr] bg-sand-50 px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                            <span>Size</span>
                            <span>Stock</span>
                            <span>SKU</span>
                          </div>
                          {variant.sizes.map((item, sizeIndex) => (
                            <div key={sizeIndex} className="grid grid-cols-[1fr_1fr_1fr] gap-2 border-t border-sand-100 p-2">
                              <input className="input-field" value={item.size} onChange={(event) => updateVariantSize(variantIndex, sizeIndex, 'size', event.target.value)} />
                              <input className="input-field" type="number" min="0" value={item.stock} onChange={(event) => updateVariantSize(variantIndex, sizeIndex, 'stock', event.target.value)} />
                              <input className="input-field" placeholder="SKU (optional)" value={item.sku || ''} onChange={(event) => updateVariantSize(variantIndex, sizeIndex, 'sku', event.target.value)} />
                            </div>
                          ))}
                        </div>

                        <label className="mt-4 flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-sand-300 bg-sand-50 px-4 py-5 text-center">
                          <ImagePlus size={24} className="text-brand" />
                          <span className="mt-2 inline-flex rounded-full border border-sand-300 bg-white px-4 py-2 text-sm font-bold text-slate-800">
                            {uploadingImages ? 'Uploading...' : 'Choose Images'}
                          </span>
                          <span className="mt-1 text-xs text-slate-500">Upload one or more images for {variant.color || 'this color'}.</span>
                          <input type="file" accept="image/*" multiple onChange={(event) => handleImageUpload(event, variantIndex)} disabled={uploadingImages} className="hidden" />
                        </label>
                        {uploadError && <p className="mt-2 text-sm font-semibold text-red-600">{uploadError}</p>}

                        {(variant.images.length > 0 || (uploadPreviews[variantIndex] || []).length > 0) && (
                          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
                            {(uploadPreviews[variantIndex] || []).map((image) => (
                              <div key={image.id} className="relative overflow-hidden rounded-xl border border-sand-200 bg-white">
                                <img src={image.url} alt={image.name} className="h-24 w-full object-cover opacity-75" />
                                <span className="absolute inset-x-0 bottom-0 bg-slate-950/70 px-2 py-1 text-center text-[10px] font-bold uppercase tracking-wide text-white">Uploading</span>
                              </div>
                            ))}
                            {variant.images.map((image, imageIndex) => (
                              <div
                                key={image}
                                draggable
                                onDragStart={(event) => event.dataTransfer.setData('text/plain', String(imageIndex))}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => dropImage(variantIndex, Number(event.dataTransfer.getData('text/plain')), imageIndex)}
                                className="relative cursor-grab overflow-hidden rounded-xl border border-sand-200 bg-white active:cursor-grabbing"
                              >
                                <img src={image} alt="" className="h-24 w-full object-cover" />
                                <div className="absolute left-2 top-2 flex gap-1">
                                  <button type="button" onClick={() => moveImage(variantIndex, imageIndex, -1)} className="rounded bg-white px-2 text-xs font-bold text-slate-700">&lt;</button>
                                  <button type="button" onClick={() => moveImage(variantIndex, imageIndex, 1)} className="rounded bg-white px-2 text-xs font-bold text-slate-700">&gt;</button>
                                </div>
                                <button type="button" onClick={() => updateField('thumbnail', image)} className={`absolute bottom-2 left-2 rounded-full px-2 py-1 text-[10px] font-bold ${form.thumbnail === image ? 'bg-slate-950 text-white' : 'bg-white text-slate-700'}`}>
                                  Thumbnail
                                </button>
                                <button type="button" onClick={() => removeImage(variantIndex, image)} className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-700 shadow-soft" aria-label="Remove image">
                                  <X size={14} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    <button type="button" onClick={addVariant} className="btn-secondary w-full gap-2">
                      <Plus size={16} />
                      Add Variant
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    ['isFeatured', 'Featured'],
                    ['isNewArrival', 'New arrival'],
                    ['isTrending', 'Trending'],
                    ['isActive', 'Active'],
                    ['couponEligible', 'Coupon eligible'],
                    ['excludeFromDiscounts', 'Exclude discounts'],
                  ].map(([field, label]) => (
                    <label key={field} className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                      <input type="checkbox" checked={form[field]} onChange={(event) => updateField(field, event.target.checked)} className="h-4 w-4 accent-brand" />
                      {label}
                    </label>
                  ))}
                </div>

                <button type="submit" disabled={saving} className="btn-primary mt-6 w-full gap-2 disabled:cursor-not-allowed disabled:opacity-60">
                  <Plus size={17} />
                  {saving ? 'Saving...' : editingProduct ? 'Update product' : 'Add product'}
                </button>
              </form>

              <section className="panel overflow-hidden p-5 sm:p-7">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Products</p>
                    <h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Inventory list</h2>
                  </div>
                  <div className="grid w-full gap-2 sm:grid-cols-[1fr_auto] lg:max-w-xl">
                    <label className="relative block">
                      <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input className="input-field pl-11" placeholder="Search products" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
                    </label>
                    <select className="input-field" value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
                      <option value="all">All stock</option>
                      <option value="low">Low stock</option>
                      <option value="out">Out of stock</option>
                    </select>
                  </div>
                </div>

                <div className="mt-6 overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-sand-200 text-xs uppercase tracking-[0.18em] text-slate-500">
                      <tr>
                        <th className="px-3 py-3">Product</th>
                        <th className="px-3 py-3">Price</th>
                        <th className="px-3 py-3">Profit</th>
                        <th className="px-3 py-3">Stock</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-100">
                      {filteredProducts.map((product) => (
                        <tr key={productId(product)}>
                          <td className="px-3 py-4">
                            <div className="flex items-center gap-3">
                              {product.image || product.images?.[0] ? (
                                <img src={product.image || product.images?.[0]} alt="" className="h-14 w-14 rounded-xl object-cover" />
                              ) : (
                                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-sand-100 text-xs font-bold text-slate-500">No image</div>
                              )}
                              <div>
                                <p className="font-bold text-slate-950">{product.title || product.name}</p>
                                <p className="mt-1 text-xs text-slate-500">{product.category} / {product.gender}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-4 font-semibold">Rs. {product.price}</td>
                          <td className="px-3 py-4 font-semibold">Rs. {Math.round((product.price || 0) - (product.costPrice || 0))}</td>
                          <td className="px-3 py-4">{product.stock ?? 0}</td>
                          <td className="px-3 py-4">
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${product.status === 'Published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                              {product.status || (product.isActive === false ? 'Draft' : 'Published')}
                            </span>
                          </td>
                          <td className="px-3 py-4">
                            <div className="flex justify-end gap-2">
                              <button type="button" onClick={() => startEdit(product)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-700">
                                <Edit3 size={16} />
                              </button>
                              <button type="button" onClick={() => handleDelete(product)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-red-100 bg-red-50 text-red-600">
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </section>
            )}

            {activeSection === 'orders' && (
            <section className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {orderMetrics.map(({ label, value, trend, Icon, tone }) => (
                  <div key={label} className="rounded-[1.5rem] border border-sand-200 bg-white p-5 shadow-soft">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{label}</span>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-sand-50">
                        <Icon size={18} className={tone} />
                      </span>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <p className="font-display text-3xl font-bold text-slate-950">{value}</p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${String(trend).startsWith('-') ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {trend}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <section className="overflow-hidden rounded-[1.75rem] border border-sand-200 bg-white shadow-soft">
                <div className="border-b border-sand-200 bg-[#fffaf3] p-5">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.28em] text-brand">Orders</p>
                      <h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Orders management</h2>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => downloadOrderExport('csv')} className="btn-secondary gap-2 px-4 py-2.5"><Download size={16} /> CSV</button>
                      <button type="button" onClick={() => downloadOrderExport('excel')} className="btn-secondary gap-2 px-4 py-2.5"><FileDown size={16} /> Excel</button>
                      <button type="button" onClick={loadAdminData} className="btn-secondary gap-2 px-4 py-2.5"><RefreshCw size={16} /> Sync</button>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 lg:grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr_auto]">
                    <label className="relative block">
                      <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input className="input-field pl-11" placeholder="Search order ID, customer, phone" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} />
                    </label>
                    <select className="input-field" value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}>
                      <option>All</option>
                      {statusOptions.map((status) => <option key={status}>{status}</option>)}
                    </select>
                    <select className="input-field" value={orderDateFilter} onChange={(event) => setOrderDateFilter(event.target.value)}>
                      {orderDateRanges.map((range) => <option key={range}>{range}</option>)}
                    </select>
                    <select className="input-field" value={orderPaymentFilter} onChange={(event) => setOrderPaymentFilter(event.target.value)}>
                      {paymentStatusOptions.map((status) => <option key={status}>{status}</option>)}
                      {orderPaymentMethods.filter((method) => method !== 'All').map((method) => <option key={method}>{method}</option>)}
                    </select>
                    <select className="input-field" value="" onChange={(event) => event.target.value && bulkUpdateOrders(event.target.value)}>
                      <option value="">Bulk Actions</option>
                      {statusOptions.map((status) => <option key={status} value={status}>Mark {status}</option>)}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-[1180px] w-full text-left text-sm">
                    <thead className="border-b border-sand-200 bg-white text-xs uppercase tracking-[0.14em] text-slate-500">
                      <tr>
                        <th className="px-4 py-4">
                          <input type="checkbox" checked={pagedOrders.length > 0 && pagedOrders.every((order) => selectedOrderIds.includes(order.id))} onChange={toggleAllPagedOrders} className="h-4 w-4 accent-brand" />
                        </th>
                        {[
                          ['id', 'Order ID'],
                          ['customer', 'Customer'],
                          ['phone', 'Phone'],
                          ['createdAt', 'Date & Time'],
                          ['items', 'Items Count'],
                          ['total', 'Amount'],
                        ].map(([field, label]) => (
                          <th key={field} className="px-4 py-4">
                            <button type="button" onClick={() => sortOrdersBy(field)} className="font-extrabold text-slate-500">{label}</button>
                          </th>
                        ))}
                        <th className="px-4 py-4">Payment Method</th>
                        <th className="px-4 py-4">Payment Status</th>
                        <th className="px-4 py-4">Order Status</th>
                        <th className="px-4 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-100">
                      {pagedOrders.map((order) => (
                        <tr key={order.id} className="transition hover:bg-sand-50/60">
                          <td className="px-4 py-4">
                            <input type="checkbox" checked={selectedOrderIds.includes(order.id)} onChange={() => toggleOrderSelection(order.id)} className="h-4 w-4 accent-brand" />
                          </td>
                          <td className="px-4 py-4 font-black text-slate-950"><div>{order.id}</div><div className="mt-1 text-xs font-semibold text-slate-500">{order.invoiceNumber || `INV-${order.id}`}</div></td>
                          <td className="px-4 py-4">
                            <div className="font-bold text-slate-950">{orderCustomerName(order)}</div>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {Number(order.total || 0) > 5000 && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-extrabold text-red-700">Fraud Alert</span>}
                              {order.status === 'Pending' && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-extrabold text-amber-700">Priority</span>}
                              {(order.paymentMethod || '').toLowerCase().includes('cash') && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-700">COD Verified</span>}
                            </div>
                          </td>
                          <td className="px-4 py-4 font-semibold text-slate-600">{orderCustomerPhone(order)}</td>
                          <td className="px-4 py-4 text-slate-600">{formatDateTime(order.createdAt)}</td>
                          <td className="px-4 py-4 font-bold text-slate-900">{getItemsCount(order)}</td>
                          <td className="px-4 py-4 font-black text-slate-950">{formatMoney(order.total)}</td>
                          <td className="px-4 py-4 text-slate-600">{order.paymentMethod || 'Cash on delivery'}</td>
                          <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${getPaymentTone(order.paymentStatus || 'Pending')}`}>{order.paymentStatus || 'Pending'}</span></td>
                          <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${getOrderStatusTone(order.status)}`}>{order.status}</span></td>
                          <td className="px-4 py-4">
                            <div className="flex justify-end gap-2">
                              <button type="button" onClick={() => setSelectedOrder(order)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-700" aria-label="View order"><Eye size={16} /></button>
                              <button type="button" onClick={() => openInvoice(order.id)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-700" aria-label="Print invoice"><Printer size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {pagedOrders.length === 0 && <p className="px-5 py-10 text-center text-sm font-semibold text-slate-500">No orders match the current filters.</p>}

                <div className="flex flex-col gap-3 border-t border-sand-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm font-semibold text-slate-500">{selectedOrderIds.length} selected / {filteredOrders.length} orders</p>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setOrderPage((current) => Math.max(1, current - 1))} className="btn-secondary px-3 py-2" aria-label="Previous page"><ChevronLeft size={16} /></button>
                    <span className="rounded-full bg-sand-50 px-4 py-2 text-sm font-bold text-slate-700">Page {orderPage} of {totalOrderPages}</span>
                    <button type="button" onClick={() => setOrderPage((current) => Math.min(totalOrderPages, current + 1))} className="btn-secondary px-3 py-2" aria-label="Next page"><ChevronRight size={16} /></button>
                  </div>
                </div>
              </section>
            </section>
            )}

            {activeSection === 'customers' && (
            <section className="panel p-5 sm:p-7">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Customers</p>
                  <h2 className="mt-2 font-display text-3xl font-bold text-slate-950">Customer management</h2>
                </div>
                <label className="relative block w-full max-w-sm">
                  <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input className="input-field pl-11" placeholder="Search customers" value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} />
                </label>
              </div>
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {filteredCustomers.map((customer) => (
                  <div key={customer.id} className="rounded-2xl border border-sand-200 bg-white p-4">
                    <p className="font-bold text-slate-950">{customer.name || customer.email}</p>
                    <p className="text-sm text-slate-500">{customer.email}</p>
                    <p className="mt-2 text-sm font-semibold text-slate-700">{customer.totalOrders} orders / Rs. {Math.round(customer.totalSpend || 0)}</p>
                    <div className="mt-3 space-y-2">
                      {(customer.orderHistory || []).slice(0, 3).map((order) => (
                        <div key={order.id} className="rounded-xl bg-sand-50 px-3 py-2 text-xs font-semibold text-slate-600">
                          {order.id} / {order.status} / Rs. {Math.round(order.total || 0)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
            )}
            {['inventory', 'coupons', 'reviews', 'settings'].includes(activeSection) && (
              <section className="panel p-7">
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">{activeSection}</p>
                <h2 className="mt-2 font-display text-3xl font-bold capitalize text-slate-950">{activeSection} controls</h2>
                <p className="mt-3 text-sm font-semibold text-slate-500">This navigation item is ready for the dedicated module. Order management remains the active production workspace.</p>
              </section>
            )}
            </div>
          </div>
        )}
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-sm" onClick={() => setSelectedOrder(null)}>
          <aside
            className="ml-auto flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="border-b border-sand-200 bg-[#fffaf3] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.28em] text-brand">Order Details</p>
                  <h2 className="mt-2 font-display text-3xl font-bold text-slate-950">{selectedOrder.id}</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">{selectedOrder.invoiceNumber || `INV-${selectedOrder.id}`}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${getOrderStatusTone(selectedOrder.status)}`}>{selectedOrder.status}</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${getPaymentTone(selectedOrder.paymentStatus || 'Pending')}`}>{selectedOrder.paymentStatus || 'Pending'}</span>
                    {Number(selectedOrder.total || 0) > 5000 && <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-extrabold text-red-700">Fraud Alert</span>}
                    {(selectedOrder.paymentMethod || '').toLowerCase().includes('cash') && <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-700">COD Verification</span>}
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedOrder(null)} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand-300 bg-white text-slate-700" aria-label="Close order drawer">
                  <X size={18} />
                </button>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <button type="button" onClick={() => openInvoice(selectedOrder.id)} className="btn-secondary gap-2 px-4 py-2.5"><Printer size={16} /> Print Invoice</button>
                <button type="button" onClick={() => openInvoice(selectedOrder.id)} className="btn-secondary gap-2 px-4 py-2.5"><FileDown size={16} /> PDF</button>
                <a className="btn-secondary gap-2 px-4 py-2.5" href={`mailto:${orderCustomerEmail(selectedOrder)}?subject=${encodeURIComponent(`KOTTNEX order ${selectedOrder.id}`)}`}><Mail size={16} /> Email</a>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <section className="rounded-2xl border border-sand-200 p-4">
                <div className="mb-4 flex items-center gap-2 font-display text-xl font-bold text-slate-950"><Users size={19} /> Customer Information</div>
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <p><span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Full Name</span><b>{orderCustomerName(selectedOrder)}</b></p>
                  <p><span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Phone Number</span><b>{orderCustomerPhone(selectedOrder)}</b></p>
                  <p><span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Email</span><b>{orderCustomerEmail(selectedOrder)}</b></p>
                  <p><span className="block text-xs font-bold uppercase tracking-wide text-slate-500">PIN Code</span><b>{selectedOrder.shippingAddress?.pinCode || selectedOrder.shippingAddress?.postalCode || 'Not set'}</b></p>
                  <p className="sm:col-span-2"><span className="block text-xs font-bold uppercase tracking-wide text-slate-500">Complete Address</span><b>{formatAddress(selectedOrder) || 'No address added'}</b></p>
                </div>
              </section>

              <section className="rounded-2xl border border-sand-200 p-4">
                <div className="mb-4 flex items-center gap-2 font-display text-xl font-bold text-slate-950"><Package size={19} /> Order Summary</div>
                <div className="space-y-3">
                  {(selectedOrder.items || []).map((item, index) => (
                    <div key={`${selectedOrder.id}-${item.productId || index}`} className="grid grid-cols-[4.5rem_1fr] gap-3 rounded-xl bg-sand-50 p-3">
                      {item.image ? <img src={item.image} alt="" className="h-20 w-18 rounded-lg object-cover" /> : <div className="flex h-20 w-18 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-400">No image</div>}
                      <div>
                        <p className="font-bold text-slate-950">{item.name || 'Product'}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500">{[item.selectedSize || item.size, item.selectedColor || item.color].filter(Boolean).join(' / ') || 'Standard variant'}</p>
                        <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-bold text-slate-600">
                          <span>Qty {item.quantity || 1}</span>
                          <span>{formatMoney(item.unitPrice || item.price)}</span>
                          <span className="text-right text-slate-950">{formatMoney(item.lineTotal || Number(item.price || item.unitPrice || 0) * Number(item.quantity || 1))}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-sand-200 p-4">
                  <div className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-slate-950"><Wallet size={18} /> Payment Details</div>
                  <select className="input-field" value={getOrderDraft(selectedOrder).paymentStatus || 'Pending'} onChange={(event) => updateOrderDetails(selectedOrder.id, 'paymentStatus', event.target.value)}>
                    {paymentStatusOptions.filter((status) => status !== 'All').map((status) => <option key={status}>{status}</option>)}
                  </select>
                  <p className="mt-3 text-sm font-semibold text-slate-600">{selectedOrder.paymentMethod || 'Cash on delivery'}</p>
                  <input className="input-field mt-3" placeholder="Transaction ID" value={getOrderDraft(selectedOrder).transactionId || ''} onChange={(event) => updateOrderDetails(selectedOrder.id, 'transactionId', event.target.value)} />
                </div>

                <div className="rounded-2xl border border-sand-200 p-4">
                  <div className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-slate-950"><Truck size={18} /> Shipping Details</div>
                  <input className="input-field" placeholder="Courier Partner" value={getOrderDraft(selectedOrder).courier || ''} onChange={(event) => updateOrderDetails(selectedOrder.id, 'courier', event.target.value)} />
                  <input className="input-field mt-3" placeholder="Tracking Number" value={getOrderDraft(selectedOrder).trackingNumber || ''} onChange={(event) => updateOrderDetails(selectedOrder.id, 'trackingNumber', event.target.value)} />
                  <input className="input-field mt-3" type="date" value={(getOrderDraft(selectedOrder).deliveryDate || '').slice(0, 10)} onChange={(event) => updateOrderDetails(selectedOrder.id, 'deliveryDate', event.target.value)} />
                  {getOrderDraft(selectedOrder).trackingNumber && <a className="mt-3 inline-flex text-sm font-bold text-brand" href={`https://www.google.com/search?q=${encodeURIComponent(`${getOrderDraft(selectedOrder).courier || ''} ${getOrderDraft(selectedOrder).trackingNumber}`)}`} target="_blank" rel="noreferrer">Tracking Link</a>}
                </div>
              </section>

              <section className="rounded-2xl border border-sand-200 p-4">
                <div className="mb-4 flex items-center gap-2 font-display text-xl font-bold text-slate-950"><History size={19} /> Timeline Activity</div>
                <div className="space-y-3">
                  {statusOptions.slice(0, 7).map((status) => {
                    const event = (selectedOrder.timeline || []).find((item) => item.status === status)
                    const isDone = Boolean(event) || status === (getOrderDraft(selectedOrder).status || selectedOrder.status)
                    return (
                      <button key={status} type="button" onClick={() => updateOrderStatus(selectedOrder.id, status)} disabled={isDone} className="grid grid-cols-[1.2rem_1fr] gap-3 text-left disabled:cursor-default">
                        <span className={`mt-1 h-3 w-3 rounded-full ${isDone ? 'bg-brand' : 'bg-sand-200'}`} />
                        <div>
                          <p className="font-bold text-slate-900">{status}</p>
                          <p className="text-xs font-semibold text-slate-500">{event ? formatDateTime(event.createdAt) : isDone ? 'Current status' : 'Click to mark as complete'}</p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-sand-200 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-bold text-slate-600">Order status
                    <select className="input-field" value={getOrderDraft(selectedOrder).status || selectedOrder.status} onChange={(event) => updateOrderStatus(selectedOrder.id, event.target.value)}>
                      {statusOptions.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                </div>
                {(selectedOrder.returnStatus && selectedOrder.returnStatus !== 'None') && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="mb-3 text-sm font-bold text-amber-900">Customer return request</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs font-bold text-slate-600">Return status
                      <select className="input-field" value={getOrderDraft(selectedOrder).returnStatus || 'Requested'} onChange={(event) => updateOrderDetails(selectedOrder.id, 'returnStatus', event.target.value)}>
                        {['Requested', 'Approved', 'Rejected', 'Received'].map((status) => <option key={status}>{status}</option>)}
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-bold text-slate-600">Refund status
                      <select className="input-field" value={getOrderDraft(selectedOrder).refundStatus || 'None'} onChange={(event) => updateOrderDetails(selectedOrder.id, 'refundStatus', event.target.value)}>
                        {['None', 'Pending', 'Processing', 'Refunded'].map((status) => <option key={status}>{status}</option>)}
                      </select>
                    </label>
                  </div>
                  <button type="button" onClick={() => updateOrderStatus(selectedOrder.id, 'Refunded')} className="btn-secondary mt-3 gap-2"><RotateCcw size={16} /> Mark refunded</button>
                </div>}
                <textarea className="input-field mt-3 min-h-24" placeholder="Add internal notes" value={getOrderDraft(selectedOrder).internalNotes || getOrderDraft(selectedOrder).adminNote || ''} onChange={(event) => updateOrderDetails(selectedOrder.id, 'internalNotes', event.target.value)} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => saveOrderDetails(selectedOrder.id)} disabled={!orderDrafts[selectedOrder.id]} className="btn-primary gap-2 disabled:cursor-not-allowed disabled:opacity-50"><ShieldCheck size={16} /> Save Details</button>
                  <a className="btn-secondary gap-2" href={`https://wa.me/${String(orderCustomerPhone(selectedOrder)).replace(/\D/g, '')}?text=${encodeURIComponent(`KOTTNEX update: order ${selectedOrder.id} is ${selectedOrder.status}.`)}`} target="_blank" rel="noreferrer"><Bell size={16} /> WhatsApp Update</a>
                  <button type="button" onClick={() => deleteOrder(selectedOrder.id)} className="btn-secondary gap-2 text-red-700"><Trash2 size={16} /> Delete</button>
                </div>
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}

