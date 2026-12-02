import { marked } from 'marked'
import DOMPurify from 'dompurify'

export const API_URL = import.meta.env.VITE_API_URL
export const SITE_URL = 'https://pluggpress.com'

marked.setOptions({ gfm: true, breaks: false })

// Markdown -> sanitized HTML. Outbound links open in a new tab; on guest posts
// marked "sponsored", they also carry rel="sponsored nofollow" (Google's rule for
// paid links), so selling a guest post can't hurt pluggpress.com's rankings.
export function renderMarkdown(markdown, { sponsored = false } = {}) {
  const html = DOMPurify.sanitize(marked.parse(markdown || ''), {
    ADD_ATTR: ['target'],
    FORBID_TAGS: ['style', 'form', 'input', 'button'],
  })
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild
  root.querySelectorAll('a[href]').forEach((a) => {
    let external = false
    try {
      const url = new URL(a.getAttribute('href'), SITE_URL)
      external = !/^(www\.)?pluggpress\.com$/i.test(url.hostname)
    } catch {
      return
    }
    if (!external) return
    a.setAttribute('target', '_blank')
    a.setAttribute('rel', sponsored ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer')
  })
  root.querySelectorAll('img').forEach((img) => {
    img.setAttribute('loading', 'lazy')
    img.setAttribute('decoding', 'async')
  })
  return root.innerHTML
}

export function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

// Rough reading time at ~225 words a minute.
export function readingMinutes(markdown) {
  const words = String(markdown || '').replace(/[#*_>`[\]()!-]/g, ' ').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 225))
}

async function request(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

export const blogApi = {
  list: (page = 1, limit = 12) => request(`/api/blog?page=${page}&limit=${limit}`),
  get: (slug) => request(`/api/blog/${encodeURIComponent(slug)}`),
  adminList: (token) => request('/api/blog/admin/posts', { token }),
  adminGet: (token, id) => request(`/api/blog/admin/posts/${id}`, { token }),
  create: (token, body) => request('/api/blog/admin/posts', { token, method: 'POST', body }),
  update: (token, id, body) => request(`/api/blog/admin/posts/${id}`, { token, method: 'PUT', body }),
  remove: (token, id) => request(`/api/blog/admin/posts/${id}`, { token, method: 'DELETE' }),
}
