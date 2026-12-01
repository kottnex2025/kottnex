const SEARCH_ALIASES = {
  pants: ['pants', 'pant', 'trouser', 'trousers', 'slacks', 'chinos'],
  trouser: ['trouser', 'trousers', 'pants', 'pant', 'slacks', 'chinos'],
  trousers: ['trouser', 'trousers', 'pants', 'pant', 'slacks', 'chinos'],
  tshirt: ['tshirt', 'tshirts', 'tee', 'tees', 't shirt', 't shirts'],
  tshirts: ['tshirt', 'tshirts', 'tee', 'tees', 't shirt', 't shirts'],
  tee: ['tee', 'tees', 'tshirt', 'tshirts', 't shirt', 't shirts'],
  sneaker: ['sneaker', 'sneakers', 'shoe', 'shoes', 'footwear'],
  sneakers: ['sneaker', 'sneakers', 'shoe', 'shoes', 'footwear'],
  shoe: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear'],
  shoes: ['shoe', 'shoes', 'sneaker', 'sneakers', 'footwear'],
  hoodie: ['hoodie', 'hoodies', 'sweatshirt', 'sweatshirts'],
  hoodies: ['hoodie', 'hoodies', 'sweatshirt', 'sweatshirts'],
  jacket: ['jacket', 'jackets', 'coat', 'coats'],
  jackets: ['jacket', 'jackets', 'coat', 'coats'],
}

export function normalizeText(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function getSearchTokens(query) {
  return normalizeText(query).split(' ').filter(Boolean).map((token) => SEARCH_ALIASES[token] || [token])
}

export function productSearchText(product) {
  return normalizeText([
    product.name,
    product.title,
    product.category,
    product.gender,
    product.description,
    product.brand,
    product.fit,
    ...(product.tags || []),
    ...(product.colors || []),
    ...(product.variants || []).flatMap((variant) => [variant.color, variant.sku]),
  ].join(' '))
}

export function matchesProductSearch(product, query) {
  const haystack = productSearchText(product)
  return getSearchTokens(query).every((aliases) => aliases.some((alias) => haystack.includes(normalizeText(alias))))
}
