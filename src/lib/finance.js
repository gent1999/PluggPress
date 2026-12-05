// Admin finance hub API client (ServerPress /api/finance/*, admin token required).
export const API_URL = import.meta.env.VITE_API_URL

async function request(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}/api/finance${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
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

const ENDPOINT = { income: 'entries', expense: 'expenses', payout: 'payouts' }

export const financeApi = {
  summary: (token) => request('/summary', { token }),
  trend: (token, range = 'last12') => request(`/monthly-trend?range=${encodeURIComponent(range)}`, { token }),
  transactions: (token, filters = {}) => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== '' && v != null))
    return request(`/transactions${qs.size ? `?${qs}` : ''}`, { token })
  },
  sources: (token) => request('/sources', { token }),
  saveSource: (token, data) =>
    data.id
      ? request(`/sources/${data.id}`, { token, method: 'PUT', body: data })
      : request('/sources', { token, method: 'POST', body: data }),
  removeSource: (token, id) => request(`/sources/${id}`, { token, method: 'DELETE' }),
  // kind: income | expense | payout (payouts can be added and deleted, not edited)
  save: (token, kind, data) =>
    data.id
      ? request(`/${ENDPOINT[kind]}/${data.id}`, { token, method: 'PUT', body: data })
      : request(`/${ENDPOINT[kind]}`, { token, method: 'POST', body: data }),
  remove: (token, kind, id) => request(`/${ENDPOINT[kind]}/${id}`, { token, method: 'DELETE' }),
}

export const money = (n) =>
  `$${(+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const shortDate = (ymd) => {
  if (!ymd) return '—'
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const label = (s) => String(s || '').replace(/_/g, ' ')
