import { useCallback, useEffect, useState } from 'react'
import FinanceLayout, { BusinessBadge, ErrorNote, inputClass, primaryButton, secondaryButton } from './FinanceLayout.jsx'
import { adminToken, useAdminLogout } from '../adminAuth.js'
import { businessLabel, financeApi, isLinked, label, money, shortDate } from '../../../lib/finance.js'

const TYPES = ['product_sale', 'guest_post', 'ad_network', 'manual', 'other']
const FEE_TYPES = ['none', 'percentage', 'fixed']
const STATUSES = ['active', 'pending', 'inactive']

const STATUS_BADGE = {
  active: 'text-emerald-400 border-emerald-400/30',
  pending: 'text-amber-400 border-amber-400/30',
  inactive: 'text-white/40 border-white/15',
}

const BLANK = { name: '', type: 'product_sale', default_gross: '', fee_type: 'none', fee_value: '', payout_threshold: '', status: 'active', notes: '' }

const netOf = (d) => {
  const gross = +d.default_gross || 0
  if (d.fee_type === 'percentage') return gross - (gross * (+d.fee_value || 0)) / 100
  if (d.fee_type === 'fixed') return gross - (+d.fee_value || 0)
  return gross
}

function SourceModal({ data: initial, onClose, onSaved, onUnauthorized }) {
  const [data, setData] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (patch) => setData((d) => ({ ...d, ...patch }))

  const save = async (e) => {
    e.preventDefault()
    if (!data.name.trim()) return setError('Name is required.')
    setSaving(true)
    try {
      await financeApi.saveSource(adminToken(), data)
      onSaved()
    } catch (err) {
      if (err.status === 401) return onUnauthorized()
      setError(err.message)
      setSaving(false)
    }
  }

  const sel = (key, options) => (
    <select className={inputClass} value={data[key]} onChange={(e) => set({ [key]: e.target.value })}>
      {options.map((o) => (
        <option key={o} value={o} className="bg-[#111]">{label(o)}</option>
      ))}
    </select>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/80 px-4 py-6" onMouseDown={onClose}>
      <form onSubmit={save} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md border border-white/10 rounded-2xl bg-[#101014] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h3 className="font-bold">{data.id ? 'Edit source' : 'Add revenue source'}</h3>
          <button type="button" onClick={onClose} className="text-white/40 hover:text-white text-xl leading-none" aria-label="Close">×</button>
        </div>
        <div className="space-y-3 px-5 py-4">
          <label className="block">
            <span className="block text-xs text-white/50 mb-1">Name</span>
            <input className={inputClass} placeholder="Fiverr, pluggpress.com…" value={data.name} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="block text-xs text-white/50 mb-1">Type</span>{sel('type', TYPES)}</label>
            <label className="block"><span className="block text-xs text-white/50 mb-1">Status</span>{sel('status', STATUSES)}</label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-xs text-white/50 mb-1">Default price ($)</span>
              <input type="number" step="0.01" min="0" className={inputClass} value={data.default_gross} onChange={(e) => set({ default_gross: e.target.value })} />
            </label>
            <label className="block"><span className="block text-xs text-white/50 mb-1">Fee type</span>{sel('fee_type', FEE_TYPES)}</label>
            <label className="block">
              <span className="block text-xs text-white/50 mb-1">{data.fee_type === 'percentage' ? 'Fee (%)' : 'Fee ($)'}</span>
              <input
                type="number" step="0.01" min="0" className={`${inputClass} disabled:opacity-40`}
                disabled={data.fee_type === 'none'} value={data.fee_value} onChange={(e) => set({ fee_value: e.target.value })}
              />
            </label>
          </div>
          {+data.default_gross > 0 && (
            <p className="text-xs text-white/40">Net per sale: <span className="text-emerald-400 font-semibold">{money(netOf(data))}</span></p>
          )}
          <label className="block">
            <span className="block text-xs text-white/50 mb-1">Payout threshold ($) <span className="text-white/30">— 0 = not tracked</span></span>
            <input type="number" step="0.01" min="0" className={inputClass} value={data.payout_threshold} onChange={(e) => set({ payout_threshold: e.target.value })} />
          </label>
          <label className="block">
            <span className="block text-xs text-white/50 mb-1">Notes</span>
            <textarea className={`${inputClass} resize-none`} rows={2} value={data.notes || ''} onChange={(e) => set({ notes: e.target.value })} />
          </label>
          {error && <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>}
        </div>
        <div className="flex justify-end gap-2 border-t border-white/10 px-5 py-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}

export default function FinanceSources() {
  const logout = useAdminLogout()
  const [sources, setSources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)

  const fail = useCallback((err) => (err.status === 401 ? logout() : setError(err.message)), [logout])

  const load = useCallback(() => {
    const token = adminToken()
    if (!token) return
    financeApi
      .sources(token)
      .then((d) => {
        setSources(d.sources)
        setError('')
      })
      .catch(fail)
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(load, [load])

  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.name}"? Its transactions are kept but will show as "Unknown".`)) return
    try {
      await financeApi.removeSource(adminToken(), s.id)
      load()
    } catch (err) {
      fail(err)
    }
  }

  const edit = (s) =>
    setEditing({
      ...s,
      default_gross: +s.default_gross || '',
      fee_value: +s.fee_value || '',
      payout_threshold: +s.payout_threshold || '',
      notes: s.notes || '',
    })

  return (
    <FinanceLayout
      title="Revenue sources"
      onSynced={load}
      action={<button onClick={() => setEditing({ ...BLANK })} className={primaryButton}>+ Add source</button>}
    >
      <ErrorNote>{error}</ErrorNote>
      {loading ? (
        <p className="text-white/40 text-sm">Loading…</p>
      ) : sources.length === 0 ? (
        <div className="border border-white/10 rounded-2xl p-10 text-center">
          <p className="text-white/40 text-sm">No sources yet. Add where your money comes from.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
          {sources.map((s) => (
            <div key={s.id} className="border border-white/10 rounded-2xl p-5 bg-white/[0.02] flex flex-col">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{s.name} <BusinessBadge business={s.business} className="ml-1" /></h3>
                  <p className="text-xs text-white/40 capitalize">{label(s.type)}</p>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-xs capitalize ${STATUS_BADGE[s.status] || STATUS_BADGE.inactive}`}>{s.status}</span>
              </div>
              <div className="space-y-0.5 text-sm flex-1">
                <p>{+s.lifetime_net > 0 ? <span className="font-semibold">{money(s.lifetime_net)} earned</span> : <span className="text-white/40">No income yet</span>}</p>
                {+s.default_gross > 0 && <p className="text-white/50">{money(s.default_gross)} per sale</p>}
                {s.fee_type === 'percentage' && +s.fee_value > 0 && <p className="text-white/50">{+s.fee_value}% fee</p>}
                {s.fee_type === 'fixed' && +s.fee_value > 0 && <p className="text-white/50">{money(s.fee_value)} flat fee</p>}
                {+s.payout_threshold > 0 && (
                  <p className="text-amber-400">{money(s.current_balance)} of {money(s.payout_threshold)} payout threshold</p>
                )}
                {s.notes && <p className="text-white/40 text-xs pt-1">{s.notes}</p>}
              </div>
              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="text-white/30">
                  {s.entry_count > 0 ? `${s.entry_count} entr${s.entry_count === 1 ? 'y' : 'ies'} · last ${shortDate(s.last_entry_date)}` : ''}
                </span>
                {isLinked(s) ? (
                  <span className="text-white/30" title={`Copied from the ${businessLabel(s.business)} finance hub. Change it there and it updates here.`}>
                    Edit in {businessLabel(s.business)}
                  </span>
                ) : (
                  <div className="flex gap-4">
                    <button onClick={() => edit(s)} className="text-amber-400 hover:text-amber-300">Edit</button>
                    <button onClick={() => remove(s)} className="text-red-400/70 hover:text-red-400">Delete</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <SourceModal
          data={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
          }}
          onUnauthorized={logout}
        />
      )}
    </FinanceLayout>
  )
}
