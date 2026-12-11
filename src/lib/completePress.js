// Admin client for Complete Press Bundle orders (ServerPress /api/complete-press/admin/*).
export const API_URL = import.meta.env.VITE_API_URL

async function request(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}/api/complete-press/admin${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}` },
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

export const completePressApi = {
  list: (token, { payment = 'paid', q = '' } = {}) => {
    const qs = new URLSearchParams({ payment, ...(q ? { q } : {}) })
    return request(`/orders?${qs}`, { token })
  },
  get: (token, id) => request(`/orders/${id}`, { token }),
  setService: (token, id, service, body) => request(`/orders/${id}/services/${service}`, { token, method: 'PUT', body }),
  verify: (token, id) => request(`/orders/${id}/verify`, { token, method: 'POST' }),
}

export const money = (cents) => (cents == null ? '—' : `$${(Number(cents) / 100).toFixed(2)}`)
export const dateTime = (v) => (v ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—')
