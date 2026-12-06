import { Fragment, useCallback, useEffect, useState } from 'react'
import FinanceLayout, { BusinessBadge, BusinessPicker, ErrorNote, inputClass, primaryButton } from './FinanceLayout.jsx'
import TransactionModal, { editDataFromTransaction } from './TransactionModal.jsx'
import { adminToken, useAdminLogout } from '../adminAuth.js'
import { BUSINESS_TEXT, businessLabel, financeApi, isLinked, label, money, shortDate } from '../../../lib/finance.js'

const TABS = [
  { key: '', label: 'All' },
  { key: 'income', label: 'Income' },
  { key: 'expense', label: 'Expenses' },
  { key: 'payout', label: 'Payouts' },
  { key: 'acquisition', label: 'Acquisitions' },
]

const KIND = {
  income: { badge: 'text-emerald-400 border-emerald-400/30', amount: 'text-emerald-400', sign: '+' },
  expense: { badge: 'text-red-400 border-red-400/30', amount: 'text-red-400', sign: '−' },
  payout: { badge: 'text-purple-400 border-purple-400/30', amount: 'text-purple-400', sign: '' },
  acquisition: { badge: 'text-slate-300 border-slate-300/30 border-dashed', amount: 'text-slate-300', sign: '−' },
}

const statusOf = (r) => {
  if (r.kind === 'payout') return 'complete'
  if (r.kind === 'income' && r.payment_status === 'paid' && r.payout_status === 'not_ready') return 'paid · not paid out'
  return label(r.payment_status)
}

const NO_FILTERS = { source_id: '', payment_status: '', from: '', to: '' }

export default function FinanceTransactions() {
  const logout = useAdminLogout()
  const [rows, setRows] = useState([])
  const [sources, setSources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('')
  const [business, setBusiness] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [expanded, setExpanded] = useState(null)
  const [modal, setModal] = useState(null)

  const fail = useCallback((err) => (err.status === 401 ? logout() : setError(err.message)), [logout])

  const load = useCallback(() => {
    const token = adminToken()
    if (!token) return
    setLoading(true)
    // "Expenses" = operating expenses; "Acquisitions" = expenses classified as acquisition.
    const kind = tab === 'acquisition' ? { type: 'expense', category: 'acquisition' }
      : tab === 'expense' ? { type: 'expense', exclude_category: 'acquisition' } : { type: tab }
    Promise.all([financeApi.transactions(token, { ...filters, ...kind, business }), financeApi.sources(token)])
      .then(([tx, src]) => {
        setRows(tx.transactions)
        setSources(src.sources)
        setError('')
      })
      .catch(fail)
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, tab, business])

  useEffect(load, [load])

  const totals = rows.reduce(
    (acc, r) => {
      if (r.kind === 'income' && r.payment_status !== 'cancelled') acc.income += +r.amount
      if (r.kind === 'expense' && r.category === 'acquisition') acc.acquisition += Math.abs(+r.amount)
      else if (r.kind === 'expense') acc.expense += Math.abs(+r.amount)
      if (r.kind === 'payout') acc.payout += +r.amount
      return acc
    },
    { income: 0, expense: 0, payout: 0, acquisition: 0 }
  )

  const remove = async (r) => {
    if (!window.confirm(`Delete this ${r.kind}? This can't be undone.`)) return
    try {
      await financeApi.remove(adminToken(), r.kind, r.id)
      load()
    } catch (err) {
      fail(err)
    }
  }

  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }))
  const filtered = Object.values(filters).some(Boolean)

  return (
    <FinanceLayout
      title="Transactions"
      onSynced={load}
      action={
        <button onClick={() => setModal({ mode: 'add', kind: tab || 'income' })} className={primaryButton}>
          + Add transaction
        </button>
      }
    >
      <ErrorNote>{error}</ErrorNote>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          ['Income', totals.income, 'text-emerald-400'],
          ['Expenses', totals.expense, 'text-red-400'],
          ['Acquisitions', totals.acquisition, 'text-slate-300'],
          ['Payouts', totals.payout, 'text-purple-400'],
        ].map(([name, value, color]) => (
          <div key={name} className="border border-white/10 rounded-xl p-3 sm:p-4 bg-white/[0.02]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">{name}</p>
            <p className={`mt-1 text-lg sm:text-2xl font-extrabold ${color}`}>{money(value)}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 border border-white/10 rounded-lg p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                tab === t.key ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <BusinessPicker value={business} onChange={setBusiness} />
      </div>

      <div className="mb-6 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
        <select className={inputClass} value={filters.source_id} onChange={(e) => setFilter({ source_id: e.target.value })} aria-label="Source">
          <option value="" className="bg-[#111]">All sources</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id} className="bg-[#111]">{s.name}{isLinked(s) ? ` (${businessLabel(s.business)})` : ''}</option>
          ))}
        </select>
        <select className={inputClass} value={filters.payment_status} onChange={(e) => setFilter({ payment_status: e.target.value })} aria-label="Status">
          <option value="" className="bg-[#111]">Any status</option>
          {['paid', 'pending', 'cancelled'].map((s) => (
            <option key={s} value={s} className="bg-[#111]">{s}</option>
          ))}
        </select>
        <input type="date" className={inputClass} value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} aria-label="From" />
        <input type="date" className={inputClass} value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} aria-label="To" />
        <button
          onClick={() => setFilters(NO_FILTERS)}
          disabled={!filtered}
          className="text-sm text-white/50 hover:text-white disabled:opacity-30 py-2"
        >
          Clear filters
        </button>
      </div>

      {loading && rows.length === 0 ? (
        <p className="text-white/40 text-sm">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="border border-white/10 rounded-2xl p-10 text-center">
          <p className="text-white/40 text-sm">{filtered || tab || business ? 'Nothing matches these filters.' : 'No transactions yet.'}</p>
        </div>
      ) : (
        <div className="border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/40">
                {/* show: undefined = always, 'sm' = from small screens up, 'xl' = wide screens only */}
                {[['Date'], ['Type', 'sm'], ['Source', 'sm'], ['Description'], ['Client / vendor', 'xl'], ['Amount'], ['Status', 'sm'], ['']].map(([h, show]) => (
                  <th key={h} className={`px-3 py-2.5 font-semibold whitespace-nowrap ${show === 'sm' ? 'hidden sm:table-cell' : show === 'xl' ? 'hidden xl:table-cell' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r) => {
                const key = `${r.kind}-${r.id}`
                const kindKey = r.kind === 'expense' && r.category === 'acquisition' ? 'acquisition' : r.kind
                const k = KIND[kindKey]
                const open = expanded === key
                return (
                  <Fragment key={key}>
                    <tr
                      className={`hover:bg-white/[0.03] ${r.kind === 'income' ? 'cursor-pointer' : ''} ${r.payment_status === 'cancelled' ? 'opacity-50' : ''}`}
                      onClick={() => r.kind === 'income' && setExpanded(open ? null : key)}
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap text-white/50">{shortDate(r.date)}</td>
                      <td className="hidden sm:table-cell px-3 py-2.5">
                        <span className={`rounded-full border px-2 py-0.5 text-xs capitalize ${k.badge}`}>{kindKey}</span>
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2.5 whitespace-nowrap">
                        {r.source_name} <BusinessBadge business={r.business} className="ml-1" />
                      </td>
                      <td className="px-3 py-2.5 max-w-[140px] sm:max-w-[240px] lg:max-w-[360px] 2xl:max-w-[520px] truncate text-white/70" title={r.description}>
                        <BusinessBadge business={r.business} className="sm:hidden mr-1.5" />
                        {r.description}
                      </td>
                      <td className="hidden xl:table-cell px-3 py-2.5 max-w-[220px] 2xl:max-w-[320px] truncate text-white/50">
                        {r.client_name || r.vendor || '—'}
                      </td>
                      <td className={`px-3 py-2.5 whitespace-nowrap font-semibold ${k.amount}`}>{k.sign}{money(Math.abs(r.amount))}</td>
                      <td className="hidden sm:table-cell px-3 py-2.5 whitespace-nowrap text-white/50">{statusOf(r)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs" onClick={(e) => e.stopPropagation()}>
                        {isLinked(r) ? (
                          <span className="text-white/30" title={`Copied from the ${businessLabel(r.business)} finance hub. Change it there and it updates here.`}>
                            <span className="sm:hidden" aria-hidden="true">🔒</span>
                            <span className="hidden sm:inline">Edit in {businessLabel(r.business)}</span>
                          </span>
                        ) : (
                          <>
                        {r.kind !== 'payout' && (
                          <button
                            onClick={() => setModal({ mode: 'edit', kind: r.kind, data: editDataFromTransaction(r) })}
                            className="text-amber-400 hover:text-amber-300 mr-3"
                          >
                            Edit
                          </button>
                        )}
                        <button onClick={() => remove(r)} className="text-red-400/70 hover:text-red-400">
                          Delete
                        </button>
                          </>
                        )}
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-white/[0.02]">
                        <td colSpan={8} className="px-3 py-3">
                          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-white/50">
                            <span className="sm:hidden">{r.source_name} · {statusOf(r)}</span>
                            {isLinked(r) && <span className={BUSINESS_TEXT[r.business] || 'text-sky-300'}>From the {businessLabel(r.business)} finance hub (read-only here)</span>}
                            <span>Gross <span className="text-white">{money(r.gross_amount)}</span></span>
                            <span>Fee <span className="text-red-400">{money(r.fee_amount)}</span></span>
                            <span>Net <span className="text-emerald-400">{money(r.net_amount)}</span></span>
                            <span>Payout <span className="text-white/80">{label(r.payout_status)}</span></span>
                            {r.client_name && <span>Client <span className="text-white/80">{r.client_name}</span></span>}
                            {/^https?:\/\//i.test(r.url || '') && (
                              <a href={r.url} target="_blank" rel="noreferrer noopener" className="text-amber-400 hover:text-amber-300 break-all">
                                {r.url}
                              </a>
                            )}
                            {r.notes && <span className="italic">{r.notes}</span>}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <TransactionModal
          mode={modal.mode}
          kind={modal.kind}
          data={modal.data}
          sources={sources}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            load()
          }}
          onUnauthorized={logout}
        />
      )}
    </FinanceLayout>
  )
}
