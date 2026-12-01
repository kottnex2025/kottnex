import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 12000,
})

const RETRYABLE_STATUS_CODES = new Set([408, 429, 502, 503, 504])

function wait(delay) {
  return new Promise((resolve) => window.setTimeout(resolve, delay))
}

// Public storefront reads should recover from a brief Render/hosting wake-up or
// network hiccup without asking the shopper to reload the page.
export async function getWithRetry(url, config = {}, attempts = 2) {
  let lastError

  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    try {
      return await api.get(url, config)
    } catch (error) {
      lastError = error
      const status = error?.response?.status
      const shouldRetry = !status || RETRYABLE_STATUS_CODES.has(status)
      if (!shouldRetry || attempt === attempts) break
      await wait(500 * (attempt + 1))
    }
  }

  throw lastError
}

export function setApiToken(nextToken) {
  if (nextToken) {
    api.defaults.headers.common.Authorization = `Bearer ${nextToken}`
  } else {
    delete api.defaults.headers.common.Authorization
  }
}

export function setApiUserEmail(email) {
  if (email) {
    api.defaults.headers.common['X-User-Email'] = email
  } else {
    delete api.defaults.headers.common['X-User-Email']
  }
}

export function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || fallbackMessage
}
