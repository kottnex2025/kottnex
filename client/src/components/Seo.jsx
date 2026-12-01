import { useEffect } from 'react'

const DEFAULT_TITLE = 'KOTTNEX | Premium Fashion for Men and Women'
const DEFAULT_DESCRIPTION =
  'Shop premium KOTTNEX fashion for men and women with curated streetwear, wishlist support, and secure checkout.'

function upsertMeta(selector, attributes) {
  let element = document.head.querySelector(selector)

  if (!element) {
    element = document.createElement('meta')
    document.head.appendChild(element)
  }

  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value)
  })
}

export default function Seo({ title = DEFAULT_TITLE, description = DEFAULT_DESCRIPTION, keywords, canonical, jsonLd }) {
  useEffect(() => {
    document.title = title

    upsertMeta('meta[name="description"]', { name: 'description', content: description })

    if (keywords) {
      upsertMeta('meta[name="keywords"]', { name: 'keywords', content: keywords })
    }

    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title })
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description })
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title })
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description })

    let link = document.head.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', canonical || window.location.href)

    let script = document.head.querySelector('script[data-KOTTNEX-seo="jsonld"]')
    if (!script) {
      script = document.createElement('script')
      script.setAttribute('type', 'application/ld+json')
      script.setAttribute('data-KOTTNEX-seo', 'jsonld')
      document.head.appendChild(script)
    }
    script.textContent = jsonLd ? JSON.stringify(jsonLd) : ''
  }, [canonical, description, jsonLd, keywords, title])

  return null
}
