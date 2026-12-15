import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import AdminHeader, { ADMIN_CONTAINER } from '../AdminHeader.jsx'
import { adminEmail, adminToken } from '../adminAuth.js'
import { BUSINESS_BADGE, BUSINESS_FILTERS, ago, businessLabel, financeApi } from '../../../lib/finance.js'

const TABS = [
  { to: '/admin/finance', label: 'Overview', end: true },
  { to: '/admin/finance/transactions', label: 'Transactions' },
  { to: '/admin/finance/sources', label: 'Sources' },
  { to: '/admin/finance/referrals', label: 'Referrals' },
]

const tabClass = ({ isActive }) =>
  `px-2.5 sm:px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
    isActive ? 'bg-amber-400 text-black font-semibold' : 'text-white/50 hover:text-white'
  }`

// Linked hubs (Cry808): synced when a finance page opens and every minute on the
// server. `onSynced` lets the page reload when the sync brought in changes.
function SyncStatus({ onSynced }) {
  const [links, setLinks] = useState([])
  const [busy, setBusy] = useState(false)
  const synced = useRef(onSynced)
  synced.current = onSynced

  const run = useCallback(() => {
    const token = adminToken()
    if (!token) return
    setBusy(true)
    financeApi
      .sync(token)
      .then((d) => {
        const configured = d.links.filter((l) => l.configured)
        setLinks(configured)
        if (configured.some((l) => l.lastResult && (l.lastResult.added_or_updated || l.lastResult.removed))) synced.current?.()
      })
      .catch(() => {})
      .finally(() => setBusy(false))
  }, [])

  useEffect(run, [run])
  if (links.length === 0) return null

  return (
    <div className="mb-6 -mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/40">
      {links.map((l) => (
        <span key={l.key} className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${l.lastError ? 'bg-red-400' : 'bg-emerald-400'}`} />
          Includes {l.label} · {l.lastError ? <span className="text-red-400">{l.lastError}</span> : `synced ${ago(l.lastSyncAt)}`}
        </span>
      ))}
      <button onClick={run} disabled={busy} className="text-amber-400 hover:text-amber-300 disabled:opacity-40">
        {busy ? 'Syncing…' : 'Sync now'}
      </button>
    </div>
  )
}

// "Cry808" chip on rows copied from a linked hub.
export function BusinessBadge({ business, className = '' }) {
  if (!business || business === 'pluggpress') return null
  return (
    <span className={`inline-block rounded-full border px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide align-middle ${BUSINESS_BADGE[business] || 'border-sky-400/40 bg-sky-400/10 text-sky-300'} ${className}`}>
      {businessLabel(business)}
    </span>
  )
}

export function BusinessPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 border border-white/10 rounded-lg p-1" role="group" aria-label="Business">
      {BUSINESS_FILTERS.map((b) => (
        <button
          key={b.key}
          onClick={() => onChange(b.key)}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
            value === b.key ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white'
          }`}
        >
          {b.label}
        </button>
      ))}
    </div>
  )
}

// Shared frame for the finance pages: admin header, title, sub-tabs, an action slot.
export default function FinanceLayout({ title, action, onSynced, children }) {
  const navigate = useNavigate()
  useEffect(() => {
    if (!adminToken()) navigate('/admin/login')
  }, [navigate])

  return (
    <>
      <Helmet>
        <title>{`${title} — Finance — PluggPress`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="pp-admin min-h-screen bg-[#08080b] text-white">
        <AdminHeader email={adminEmail()} />
        <main className={`${ADMIN_CONTAINER} py-8 sm:py-10`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Finance</p>
              <h1 className="text-2xl font-bold">{title}</h1>
            </div>
            {action}
          </div>
          <nav className="mb-8 flex gap-1 overflow-x-auto border border-white/10 rounded-xl p-1 w-fit max-w-full">
            {TABS.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className={tabClass}>
                {t.label}
              </NavLink>
            ))}
          </nav>
          <SyncStatus onSynced={onSynced} />
          {children}
        </main>
      </div>
    </>
  )
}

export function Panel({ title, right, children, className = '' }) {
  return (
    <section className={`border border-white/10 rounded-2xl bg-white/[0.02] overflow-hidden ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function ErrorNote({ children }) {
  if (!children) return null
  return <div className="mb-6 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{children}</div>
}

export const primaryButton =
  'px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black rounded-lg text-sm font-bold transition-colors disabled:opacity-50'
export const secondaryButton =
  'px-4 py-2 border border-white/15 hover:border-white/30 text-white/70 hover:text-white rounded-lg text-sm transition-colors'
export const inputClass =
  'w-full bg-white/[0.04] border border-white/10 focus:border-amber-400/60 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 outline-none transition-colors [color-scheme:dark]'
