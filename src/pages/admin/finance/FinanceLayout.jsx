import { useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import AdminHeader from '../AdminHeader.jsx'
import { adminEmail, adminToken } from '../adminAuth.js'

const TABS = [
  { to: '/admin/finance', label: 'Overview', end: true },
  { to: '/admin/finance/transactions', label: 'Transactions' },
  { to: '/admin/finance/sources', label: 'Sources' },
]

const tabClass = ({ isActive }) =>
  `px-3 py-1.5 rounded-lg text-sm transition-colors ${
    isActive ? 'bg-amber-400 text-black font-semibold' : 'text-white/50 hover:text-white'
  }`

// Shared frame for the finance pages: admin header, title, sub-tabs, an action slot.
export default function FinanceLayout({ title, action, children }) {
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
      <div className="min-h-screen bg-[#08080b] text-white">
        <AdminHeader email={adminEmail()} />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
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
