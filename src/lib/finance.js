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

const withQs = (path, params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return `${path}${qs.size ? `?${qs}` : ''}`
}

const ENDPOINT = { income: 'entries', expense: 'expenses', payout: 'payouts' }

export const financeApi = {
  // business: '' (everything) | 'pluggpress' | 'cry808'
  summary: (token, business = '') => request(withQs('/summary', { business }), { token }),
  trend: (token, range = 'last12', business = '') => request(withQs('/monthly-trend', { range, business }), { token }),
  transactions: (token, filters = {}) => request(withQs('/transactions', filters), { token }),
  sources: (token, business = '') => request(withQs('/sources', { business }), { token }),
  links: (token) => request('/links', { token }),
  sync: (token) => request('/sync', { token, method: 'POST' }),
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

  // Referral partners (money PluggPress owes on referred sales).
  partners: (token) => request('/referral-partners', { token }),
  partner: (token, id) => request(`/referral-partners/${id}`, { token }),
  savePartner: (token, data) =>
    data.id
      ? request(`/referral-partners/${data.id}`, { token, method: 'PUT', body: data })
      : request('/referral-partners', { token, method: 'POST', body: data }),
  removePartner: (token, id) => request(`/referral-partners/${id}`, { token, method: 'DELETE' }),
  // Attribute any income (also rows synced from Cry808/ArtistHeat/2koveralls); partner null = remove.
  setReferral: (token, entryId, body) => request(`/entries/${entryId}/referral`, { token, method: 'PUT', body }),
  recordReferralPayout: (token, partnerId, body) =>
    request(`/referral-partners/${partnerId}/payouts`, { token, method: 'POST', body }),
  undoReferralPayout: (token, payoutId) => request(`/referral-payouts/${payoutId}`, { token, method: 'DELETE' }),
  markCommissionReviewed: (token, id) => request(`/referral-commissions/${id}/reviewed`, { token, method: 'POST' }),
}

// Commission on the GROSS (before payment fees), rounded to cents -- same as the API.
export const commissionOf = (gross, rate) => Math.round(Math.round((+gross || 0) * 100) * (+rate || 0) / 100) / 100

export const money = (n) =>
  `$${(+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const shortDate = (ymd) => {
  if (!ymd) return '—'
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const label = (s) => String(s || '').replace(/_/g, ' ')

// Linked businesses: rows copied in from another finance hub (Cry808) are read-only here.
export const HOME_BUSINESS = 'pluggpress'
export const BUSINESS_LABEL = { pluggpress: 'PluggPress', cry808: 'Cry808', artistheat: 'ArtistHeat', '2koveralls': '2koveralls' }
// Badge colours per linked business (full class names so Tailwind keeps them).
export const BUSINESS_BADGE = {
  cry808: 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-300',
  artistheat: 'border-orange-400/40 bg-orange-400/10 text-orange-300',
  '2koveralls': 'border-sky-400/40 bg-sky-400/10 text-sky-300',
}
export const BUSINESS_TEXT = { cry808: 'text-fuchsia-300', artistheat: 'text-orange-300', '2koveralls': 'text-sky-300' }
export const BUSINESS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'pluggpress', label: 'PluggPress' },
  { key: 'cry808', label: 'Cry808' },
  { key: 'artistheat', label: 'ArtistHeat' },
  { key: '2koveralls', label: '2koveralls' },
]
export const businessLabel = (key) => BUSINESS_LABEL[key] || key
export const isLinked = (row) => !!row?.business && row.business !== HOME_BUSINESS

export const ago = (iso) => {
  if (!iso) return 'never'
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86400)} d ago`
}
