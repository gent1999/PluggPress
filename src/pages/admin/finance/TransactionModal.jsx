import { useState } from 'react'
import { commissionOf, financeApi, isLinked, label, money } from '../../../lib/finance.js'
import { adminToken } from '../adminAuth.js'
import { inputClass, primaryButton, secondaryButton } from './FinanceLayout.jsx'

const PAYMENT_STATUS = ['pending', 'paid', 'cancelled']
const PAYOUT_STATUS = ['not_ready', 'ready_for_payout', 'paid_out']
const EXPENSE_PAYMENT = ['paid', 'pending']
// 'acquisition' = buying a site/brand: in lifetime totals, kept apart from operating expenses.
const CATEGORIES = ['domain', 'hosting', 'software', 'ads', 'other', 'acquisition']
const CYCLES = ['one_time', 'monthly', 'yearly']
const SOLD_OPTIONS = ['Genius submission', 'Cry808 article', 'ArtistHeat article']
const OTHER = '__other__'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const blank = (kind) =>
  ({
    income: {
      date: today(), source_id: '', title: '', url: '', client_name: '',
      gross_amount: '', fee_amount: '', net_amount: '',
      payment_status: 'paid', payout_status: 'not_ready', notes: '',
      referral_partner_id: '', commission_amount: '', commission_status: '',
    },
    expense: {
      date: today(), name: '', category: 'other', amount: '', billing_cycle: 'one_time',
      vendor: '', renewal_date: '', payment_status: 'paid', notes: '',
    },
    payout: { date: today(), source_id: '', amount: '', notes: '', mark_entries_paid: true },
  })[kind]

// A row from GET /api/finance/transactions -> the edit form's fields.
export function editDataFromTransaction(row) {
  if (row.kind === 'income') {
    return {
      id: row.id, date: row.date || today(), source_id: row.source_id || '', title: row.title || '',
      url: row.url || '', client_name: row.client_name || '', gross_amount: row.gross_amount ?? '',
      fee_amount: row.fee_amount ?? '', net_amount: row.net_amount ?? '',
      payment_status: row.payment_status || 'pending', payout_status: row.payout_status || 'not_ready',
      notes: row.notes || '',
      // Referral partner (optional). A hand-adjusted commission is kept as typed.
      referral_partner_id: row.referral_partner_id || '',
      original_partner_id: row.referral_partner_id || '',
      commission_amount: row.commission_manual ? row.commission_amount ?? '' : '',
      commission_status: row.commission_status || '',
      commission_rate: row.commission_rate ?? '',
    }
  }
  return {
    id: row.id, name: row.description || '', category: row.category || 'other', amount: row.net_amount ?? '',
    billing_cycle: row.billing_cycle || 'one_time', vendor: row.vendor || '', date: row.date || today(),
    renewal_date: row.renewal_date || '', payment_status: row.payment_status || 'paid', notes: row.notes || '',
  }
}

const KINDS = {
  income: { label: 'Income', on: 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300' },
  expense: { label: 'Expense', on: 'border-red-400/60 bg-red-400/10 text-red-300' },
  payout: { label: 'Payout', on: 'border-purple-400/60 bg-purple-400/10 text-purple-300' },
}

function Field({ label: text, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs text-white/50 mb-1">{text}</span>
      {children}
    </label>
  )
}

const Select = ({ value, onChange, options, render = label }) => (
  <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
    {options.map((o) => (
      <option key={o} value={o} className="bg-[#111]">
        {render(o)}
      </option>
    ))}
  </select>
)

// Add / edit one transaction. When editing, the kind is fixed (they are separate tables).
// Referral partner + commission on an income form. The commission is worked out on
// the GROSS (before payment fees) and can be adjusted by hand. Once paid out it is locked.
export function ReferralFields({ data, set, partners, gross, net }) {
  const settled = data.commission_status === 'settled'
  const partner = partners.find((p) => String(p.id) === String(data.referral_partner_id))
  // An existing commission keeps the rate it was recorded with; a new one uses the partner's current rate.
  const keepsRate = !!data.commission_status && data.commission_rate !== '' && data.commission_rate != null
    && String(data.referral_partner_id) === String(data.original_partner_id)
  const rate = keepsRate ? +data.commission_rate : partner ? +partner.commission_rate : 0
  const auto = partner ? commissionOf(gross, rate) : 0
  const commission = data.commission_amount !== '' ? +data.commission_amount || 0 : auto
  const options = partners.filter((p) => p.status === 'active' || String(p.id) === String(data.referral_partner_id))
  if (partners.length === 0) return null
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Referral partner (optional)">
          <select
            className={`${inputClass} disabled:opacity-50`}
            disabled={settled}
            value={data.referral_partner_id}
            onChange={(e) => set({ referral_partner_id: e.target.value, commission_amount: '' })}
          >
            <option value="" className="bg-[#111]">None</option>
            {options.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#111]">{p.name} ({+p.commission_rate}%)</option>
            ))}
          </select>
        </Field>
        {partner && (
          <Field label={`Commission ($) · ${+rate}% of gross`}>
            <input
              type="number" step="0.01" min="0"
              className={`${inputClass} disabled:opacity-50`}
              disabled={settled}
              placeholder={auto.toFixed(2)}
              value={data.commission_amount}
              onChange={(e) => set({ commission_amount: e.target.value })}
            />
          </Field>
        )}
      </div>
      {partner && (
        <p className="text-[11px] text-white/40">
          {settled
            ? 'This commission was already paid out, so it is locked.'
            : data.commission_amount !== ''
              ? <>Adjusted by hand (calculated: {money(auto)}). Clear the box to use the calculated amount.</>
              : <>Calculated on the gross {money(gross)}, before fees. Leave empty to keep it calculated.</>}
          {' '}Net after commission: <span className="text-emerald-400 font-semibold">{money(Math.max(0, net - commission))}</span>
        </p>
      )}
    </div>
  )
}

// Request body for the referral part of a save (nothing when it is locked).
export const referralBody = (data) =>
  data.commission_status === 'settled'
    ? {}
    : { referral_partner_id: data.referral_partner_id || null, commission_amount: data.referral_partner_id ? data.commission_amount : '' }

export default function TransactionModal({ mode, kind: initialKind, data: initialData, sources, partners = [], onClose, onSaved, onUnauthorized }) {
  const [kind, setKind] = useState(initialKind)
  const [data, setData] = useState(initialData || blank(initialKind))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // "What was sold": one of SOLD_OPTIONS, or Other with free text (kept in data.title).
  const [soldChoice, setSoldChoice] = useState(() => {
    const t = initialData?.title || ''
    if (!t) return ''
    return SOLD_OPTIONS.includes(t) ? t : OTHER
  })

  const set = (patch) => setData((d) => ({ ...d, ...patch }))
  const switchKind = (k) => {
    setKind(k)
    setData(blank(k))
    setSoldChoice('')
    setError('')
  }

  // Picking a source fills in its default price and fee.
  // Typing the gross recalculates the fee from the selected source (e.g. Fiverr's 20%)
  // and clears Net so it follows gross minus fee. Both stay editable afterwards.
  const setGross = (value) => {
    const src = sources.find((s) => String(s.id) === String(data.source_id))
    const gross = +value || 0
    if (!src || src.fee_type === 'none') return set({ gross_amount: value, net_amount: '' })
    const fee = src.fee_type === 'percentage' ? (gross * (+src.fee_value || 0)) / 100 : Math.min(gross, +src.fee_value || 0)
    set({ gross_amount: value, fee_amount: gross ? fee.toFixed(2) : '', net_amount: '' })
  }

  const pickSource = (sourceId) => {
    const src = sources.find((s) => String(s.id) === String(sourceId))
    if (!src || kind !== 'income') return set({ source_id: sourceId })
    // No default price on the source: keep the gross already typed, just apply this source's fee.
    const gross = +src.default_gross || +data.gross_amount || 0
    const fee = src.fee_type === 'percentage' ? (gross * (+src.fee_value || 0)) / 100 : src.fee_type === 'fixed' ? Math.min(gross, +src.fee_value || 0) : 0
    if (!gross) return set({ source_id: sourceId })
    set({ source_id: sourceId, gross_amount: gross.toFixed(2), fee_amount: fee ? fee.toFixed(2) : '', net_amount: Math.max(0, gross - fee).toFixed(2) })
  }

  const save = async (e) => {
    e.preventDefault()
    setError('')
    if (kind === 'expense' && !data.name.trim()) return setError('Name is required.')
    if (kind === 'payout' && (!data.source_id || !(+data.amount > 0))) return setError('Pick a source and enter an amount.')
    setSaving(true)
    try {
      const { referral_partner_id, commission_amount, commission_status, commission_rate, original_partner_id, ...rest } = data
      const body = kind === 'income' ? { ...rest, ...referralBody(data) } : rest
      await financeApi.save(adminToken(), kind, body)
      onSaved()
    } catch (err) {
      if (err.status === 401) return onUnauthorized()
      setError(err.message)
      setSaving(false)
    }
  }

  // Sources copied from a linked hub (Cry808) can't be used for PluggPress's own rows.
  const sourceOptions = sources.filter((s) => !isLinked(s) && (kind === 'payout' || s.status !== 'inactive' || String(s.id) === String(data.source_id)))
  const autoNet = Math.max(0, (+data.gross_amount || 0) - (+data.fee_amount || 0))

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/80 px-4 py-6" onMouseDown={onClose}>
      <form
        onSubmit={save}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-xl border border-white/10 rounded-2xl bg-[#101014] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h3 className="font-bold">{mode === 'add' ? 'Add transaction' : `Edit ${KINDS[kind].label.toLowerCase()}`}</h3>
          <button type="button" onClick={onClose} className="text-white/40 hover:text-white text-xl leading-none" aria-label="Close">
            ×
          </button>
        </div>

        <div className="space-y-3 px-5 py-4">
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(KINDS).map(([k, m]) => (
              <button
                key={k}
                type="button"
                disabled={mode === 'edit'}
                onClick={() => switchKind(k)}
                className={`border rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  kind === k ? m.on : 'border-white/10 text-white/40 hover:border-white/25'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {kind === 'income' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Date">
                  <input type="date" className={inputClass} value={data.date} onChange={(e) => set({ date: e.target.value })} />
                </Field>
                <Field label="Source">
                  <select className={inputClass} value={data.source_id} onChange={(e) => pickSource(e.target.value)}>
                    <option value="" className="bg-[#111]">No source</option>
                    {sourceOptions.map((s) => (
                      <option key={s.id} value={s.id} className="bg-[#111]">{s.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="What was sold">
                  <select
                    className={inputClass}
                    value={soldChoice}
                    onChange={(e) => {
                      setSoldChoice(e.target.value)
                      set({ title: e.target.value === OTHER ? '' : e.target.value })
                    }}
                  >
                    <option value="" className="bg-[#111]">Select…</option>
                    {SOLD_OPTIONS.map((o) => (
                      <option key={o} value={o} className="bg-[#111]">{o}</option>
                    ))}
                    <option value={OTHER} className="bg-[#111]">Other</option>
                  </select>
                  {soldChoice === OTHER && (
                    <input
                      className={`${inputClass} mt-2`}
                      placeholder="Type what was sold"
                      autoFocus
                      value={data.title}
                      onChange={(e) => set({ title: e.target.value })}
                    />
                  )}
                </Field>
                <Field label="Client / artist">
                  <input className={inputClass} placeholder="Name" value={data.client_name} onChange={(e) => set({ client_name: e.target.value })} />
                </Field>
              </div>
              <Field label="Link (optional)">
                <input className={inputClass} placeholder="https://pluggpress.com/blog/…" value={data.url} onChange={(e) => set({ url: e.target.value })} />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Gross ($)">
                  <input type="number" step="0.01" min="0" className={inputClass} value={data.gross_amount} onChange={(e) => setGross(e.target.value)} />
                </Field>
                <Field label="Fee ($)">
                  <input type="number" step="0.01" min="0" className={inputClass} value={data.fee_amount} onChange={(e) => set({ fee_amount: e.target.value })} />
                </Field>
                <Field label="Net ($)">
                  <input type="number" step="0.01" min="0" className={inputClass} placeholder={autoNet ? autoNet.toFixed(2) : ''} value={data.net_amount} onChange={(e) => set({ net_amount: e.target.value })} />
                </Field>
              </div>
              <p className="text-[11px] text-white/30">Leave Net empty to use gross minus fee ({money(autoNet)}).</p>
              <ReferralFields
                data={data}
                set={set}
                partners={partners}
                gross={+data.gross_amount || 0}
                net={data.net_amount !== '' ? +data.net_amount || 0 : autoNet}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Payment status">
                  <Select value={data.payment_status} onChange={(v) => set({ payment_status: v })} options={PAYMENT_STATUS} />
                </Field>
                <Field label="Payout status">
                  <Select value={data.payout_status} onChange={(v) => set({ payout_status: v })} options={PAYOUT_STATUS} />
                </Field>
              </div>
            </>
          )}

          {kind === 'expense' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Name">
                  <input className={inputClass} placeholder="Domain renewal" value={data.name} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <Field label="Vendor">
                  <input className={inputClass} placeholder="Namecheap, Cloudflare…" value={data.vendor} onChange={(e) => set({ vendor: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category">
                  <Select value={data.category} onChange={(v) => set({ category: v })} options={CATEGORIES} />
                </Field>
                <Field label="Billing">
                  <Select value={data.billing_cycle} onChange={(v) => set({ billing_cycle: v })} options={CYCLES} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                  <input type="date" className={inputClass} value={data.date} onChange={(e) => set({ date: e.target.value })} />
                </Field>
                <Field label="Amount ($)">
                  <input type="number" step="0.01" min="0" className={inputClass} value={data.amount} onChange={(e) => set({ amount: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Payment status">
                  <Select value={data.payment_status} onChange={(v) => set({ payment_status: v })} options={EXPENSE_PAYMENT} />
                </Field>
                <Field label="Renews on (optional)">
                  <input type="date" className={inputClass} value={data.renewal_date} onChange={(e) => set({ renewal_date: e.target.value })} />
                </Field>
              </div>
            </>
          )}

          {kind === 'payout' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Source">
                  <select className={inputClass} value={data.source_id} onChange={(e) => set({ source_id: e.target.value })}>
                    <option value="" className="bg-[#111]">Pick a source</option>
                    {sourceOptions.map((s) => (
                      <option key={s.id} value={s.id} className="bg-[#111]">{s.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Amount ($)">
                  <input type="number" step="0.01" min="0" className={inputClass} value={data.amount} onChange={(e) => set({ amount: e.target.value })} />
                </Field>
              </div>
              <Field label="Date">
                <input type="date" className={inputClass} value={data.date} onChange={(e) => set({ date: e.target.value })} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-white/70 cursor-pointer">
                <input type="checkbox" checked={!!data.mark_entries_paid} onChange={(e) => set({ mark_entries_paid: e.target.checked })} className="accent-amber-400" />
                Mark this source's unpaid income as paid out
              </label>
            </>
          )}

          <Field label="Notes">
            <textarea className={`${inputClass} resize-none`} rows={2} value={data.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>

          {error && <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>}
        </div>

        <div className="flex justify-end gap-2 border-t border-white/10 px-5 py-4">
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}
