import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FinanceLayout, { BusinessBadge, ErrorNote, Panel, inputClass, primaryButton, secondaryButton } from './FinanceLayout.jsx'
import { adminToken, useAdminLogout } from '../adminAuth.js'
import { financeApi, money, shortDate } from '../../../lib/finance.js'

// Referral partners: money PluggPress OWES on sales they referred (the mirror
// image of "waiting for payout", which is money owed TO PluggPress). Payouts are
// recorded by hand after paying the partner (e.g. by Zelle); nothing is sent from here.

const BLANK = { name: '', contact_name: '', commission_rate: '', min_payout: '', payment_method: '', status: 'active', notes: '' }
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const pct = (n) => `${+(+n || 0).toFixed(2)}%`

const COMMISSION_BADGE = {
  pending: 'text-amber-400 border-amber-400/30',
  settled: 'text-emerald-400 border-emerald-400/30',
  void: 'text-white/40 border-white/15',
}
const VOID_REASON = { refunded: 'income refunded', entry_deleted: 'income deleted', removed: 'referral removed', reassigned: 'moved to another partner' }

function Modal({ title, onClose, onSubmit, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/80 px-4 py-6" onMouseDown={onClose}>
      <form onSubmit={onSubmit} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md border border-white/10 rounded-2xl bg-[#101014] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h3 className="font-bold">{title}</h3>
          <button type="button" onClick={onClose} className="text-white/40 hover:text-white text-xl leading-none" aria-label="Close">×</button>
        </div>
        <div className="space-y-3 px-5 py-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-white/10 px-5 py-4">{footer}</div>
      </form>
    </div>
  )
}

const Field = ({ label, children }) => (
  <label className="block">
    <span className="block text-xs text-white/50 mb-1">{label}</span>
    {children}
  </label>
)

function PartnerModal({ data: initial, onClose, onSaved, onUnauthorized }) {
  const [data, setData] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (patch) => setData((d) => ({ ...d, ...patch }))
  const rateChanged = initial.id && +initial.commission_rate !== +data.commission_rate

  const save = async (e) => {
    e.preventDefault()
    if (!data.name.trim()) return setError('Partner name is required.')
    if (data.commission_rate === '' || +data.commission_rate < 0 || +data.commission_rate > 100) return setError('Commission must be between 0 and 100%.')
    setSaving(true)
    try {
      await financeApi.savePartner(adminToken(), data)
      onSaved()
    } catch (err) {
      if (err.status === 401) return onUnauthorized()
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title={data.id ? 'Edit referral partner' : 'Add referral partner'}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Saving…' : 'Save'}</button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Partner name">
          <input className={inputClass} placeholder="Countdown Entertainment" value={data.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Contact name">
          <input className={inputClass} value={data.contact_name || ''} onChange={(e) => set({ contact_name: e.target.value })} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Commission (% of gross)">
          <input type="number" step="0.01" min="0" max="100" className={inputClass} value={data.commission_rate} onChange={(e) => set({ commission_rate: e.target.value })} />
        </Field>
        <Field label="Minimum payout ($)">
          <input type="number" step="0.01" min="0" className={inputClass} value={data.min_payout} onChange={(e) => set({ min_payout: e.target.value })} />
        </Field>
      </div>
      {rateChanged && (
        <p className="text-xs text-amber-400/80">The new rate applies to new referrals only. Commissions already recorded keep their own rate.</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Payment method">
          <input className={inputClass} placeholder="Zelle, PayPal…" value={data.payment_method || ''} onChange={(e) => set({ payment_method: e.target.value })} />
        </Field>
        <Field label="Status">
          <select className={inputClass} value={data.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="active" className="bg-[#111]">Active</option>
            <option value="inactive" className="bg-[#111]">Inactive</option>
          </select>
        </Field>
      </div>
      <Field label="Notes">
        <textarea className={`${inputClass} resize-none`} rows={2} value={data.notes || ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      {error && <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>}
    </Modal>
  )
}

function PayoutModal({ partner, onClose, onSaved, onUnauthorized }) {
  const [data, setData] = useState({ date: today(), payment_method: partner.payment_method || '', notes: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (patch) => setData((d) => ({ ...d, ...patch }))

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      // The amount is exactly what is owed now; the API refuses anything else (no double payouts).
      await financeApi.recordReferralPayout(adminToken(), partner.id, { ...data, amount: partner.outstanding })
      onSaved()
    } catch (err) {
      if (err.status === 401) return onUnauthorized()
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title={`Record payout: ${partner.name}`}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Saving…' : `Record ${money(partner.outstanding)} payout`}</button>
        </>
      }
    >
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">Amount owed</p>
        <p className="mt-1 text-2xl font-extrabold text-amber-400">{money(partner.outstanding)}</p>
        <p className="mt-1 text-xs text-white/40">
          Settles all {partner.pending_count} pending commission{partner.pending_count === 1 ? '' : 's'} and adds one "commission" expense.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date paid">
          <input type="date" className={inputClass} value={data.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Payment method">
          <input className={inputClass} value={data.payment_method} onChange={(e) => set({ payment_method: e.target.value })} />
        </Field>
      </div>
      <Field label="Notes (optional)">
        <textarea className={`${inputClass} resize-none`} rows={2} placeholder="Zelle confirmation number…" value={data.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <p className="text-[11px] text-white/30">This only records a payment you have already made. No money is sent from here.</p>
      {error && <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>}
    </Modal>
  )
}

// One partner's balance card. Also used on the Overview (compact).
export function ReferralPartnerCard({ p, onPayout, onEdit, onHistory, selected, compact = false }) {
  return (
    <div className={`border rounded-2xl p-5 bg-white/[0.02] flex flex-col ${selected ? 'border-amber-400/50' : 'border-white/10'}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold truncate">{p.name}</h3>
          <p className="text-xs text-white/40 truncate">
            {[p.contact_name, `${pct(p.commission_rate)} of gross`, p.payment_method].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs capitalize ${p.status === 'active' ? 'text-emerald-400 border-emerald-400/30' : 'text-white/40 border-white/15'}`}>
          {p.status}
        </span>
      </div>
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">Owed</p>
          <p className="text-2xl font-extrabold text-amber-400">{money(p.outstanding)}</p>
        </div>
        <span className="text-sm text-white/40">min. payout {money(p.min_payout)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div className={`h-full rounded-full ${p.eligible ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${p.progress}%` }} />
      </div>
      <p className={`mt-1 text-xs ${p.eligible ? 'text-emerald-400' : 'text-white/40'}`}>
        {p.eligible ? 'Ready to pay out' : p.outstanding > 0 ? `${money(p.remaining)} until the minimum payout` : 'Nothing owed right now'}
      </p>
      {!compact && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <div><p className="text-white/40">Referred revenue</p><p className="font-semibold">{money(p.referred_gross)}</p></div>
          <div><p className="text-white/40">Commissions earned</p><p className="font-semibold">{money(p.lifetime_earned)}</p></div>
          <div><p className="text-white/40">Paid out</p><p className="font-semibold">{money(p.lifetime_paid)}</p></div>
        </div>
      )}
      {p.review_count > 0 && (
        <p className="mt-2 text-xs text-orange-400">⚠ {p.review_count} commission{p.review_count === 1 ? '' : 's'} need a look (income changed after payout)</p>
      )}
      {(onPayout || onEdit || onHistory) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          {onPayout && (
            <button
              onClick={() => onPayout(p)}
              disabled={!p.eligible}
              title={p.eligible ? '' : 'Available once the balance reaches the minimum payout'}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Record payout
            </button>
          )}
          {onHistory && <button onClick={() => onHistory(p)} className="text-amber-400 hover:text-amber-300">{selected ? 'Hide history' : 'History'}</button>}
          {onEdit && <button onClick={() => onEdit(p)} className="text-white/50 hover:text-white">Edit</button>}
        </div>
      )}
    </div>
  )
}

function History({ partnerId, version, onChanged, fail }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    financeApi.partner(adminToken(), partnerId).then(setData).catch(fail)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId, version])

  const undo = async (x) => {
    if (!window.confirm(`Undo the ${money(x.amount)} payout of ${shortDate(x.date)}? Its commissions become owed again and its expense is removed. Only do this if it was recorded by mistake.`)) return
    try {
      await financeApi.undoReferralPayout(adminToken(), x.id)
      onChanged()
    } catch (err) {
      fail(err)
    }
  }
  const reviewed = async (c) => {
    try {
      await financeApi.markCommissionReviewed(adminToken(), c.id)
      onChanged()
    } catch (err) {
      fail(err)
    }
  }

  if (!data) return <p className="text-white/40 text-sm">Loading…</p>
  const { partner, commissions, payouts } = data

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
      <Panel title={`${partner.name}: commissions`} className="xl:col-span-2 min-w-0"
        right={<Link to={`/admin/finance/transactions?referral_partner_id=${partner.id}`} className="text-xs text-amber-400 hover:text-amber-300">In transactions →</Link>}>
        {commissions.length === 0 ? (
          <p className="px-4 py-6 text-sm text-white/30">No referred income yet. Pick this partner on an income transaction to start.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/40">
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Income</th>
                  <th className="hidden sm:table-cell px-3 py-2.5 font-semibold">Gross</th>
                  <th className="px-3 py-2.5 font-semibold">Commission</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {commissions.map((c) => (
                  <tr key={c.id} className={c.status === 'void' ? 'opacity-50' : ''}>
                    <td className="px-3 py-2.5 whitespace-nowrap text-white/50 align-top">{shortDate(c.entry_date)}</td>
                    <td className="px-3 py-2.5 max-w-[160px] sm:max-w-[320px] align-top">
                      <div className="truncate">
                        <BusinessBadge business={c.entry_business} className="mr-1.5" />
                        {c.entry_label || c.source_name || 'Income'}
                      </div>
                      {c.review_note && (
                        <div className="mt-1 text-xs text-orange-400 whitespace-normal">
                          ⚠ {c.review_note}{' '}
                          <button onClick={() => reviewed(c)} className="text-amber-400 hover:text-amber-300 underline">Mark reviewed</button>
                        </div>
                      )}
                      {c.notes && <div className="mt-1 text-xs text-white/30 whitespace-pre-line">{c.notes}</div>}
                    </td>
                    <td className="hidden sm:table-cell px-3 py-2.5 whitespace-nowrap text-white/60 align-top">{money(c.gross_amount)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap align-top">
                      <span className="font-semibold">{money(c.amount)}</span>
                      <span className="text-white/30"> · {pct(c.commission_rate)}</span>
                      {c.manual_override && <span className="ml-1 text-[10px] uppercase tracking-wide text-sky-300" title={`Calculated: ${money(c.calculated_amount)}`}>adjusted</span>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap align-top">
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${COMMISSION_BADGE[c.status]}`}>{c.status === 'settled' ? 'paid' : c.status}</span>
                      {c.status === 'void' && c.void_reason && <div className="mt-1 text-[11px] text-white/30">{VOID_REASON[c.void_reason] || c.void_reason}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="Payouts recorded" className="min-w-0">
        {payouts.length === 0 ? (
          <p className="px-4 py-6 text-sm text-white/30">No payouts yet.</p>
        ) : (
          <div className="divide-y divide-white/5">
            {payouts.map((x) => (
              <div key={x.id} className="px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-emerald-400">{money(x.amount)}</span>
                  <span className="text-white/40 text-xs">{shortDate(x.date)}</span>
                </div>
                <div className="mt-0.5 text-xs text-white/40">
                  {[x.payment_method, `${x.commission_count} commission${x.commission_count === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
                </div>
                {x.notes && <div className="mt-0.5 text-xs text-white/30">{x.notes}</div>}
                <button onClick={() => undo(x)} className="mt-1 text-xs text-red-400/70 hover:text-red-400">Undo payout</button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}

export default function FinanceReferrals() {
  const logout = useAdminLogout()
  const [partners, setPartners] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [paying, setPaying] = useState(null)
  const [selected, setSelected] = useState(null)
  const [version, setVersion] = useState(0)

  const fail = useCallback((err) => (err.status === 401 ? logout() : setError(err.message)), [logout])

  const load = useCallback(() => {
    const token = adminToken()
    if (!token) return
    financeApi
      .partners(token)
      .then((d) => {
        setPartners(d.partners)
        setError('')
        setVersion((v) => v + 1)
      })
      .catch(fail)
      .finally(() => setLoading(false))
  }, [fail])

  useEffect(load, [load])

  const edit = (p) =>
    setEditing({ ...BLANK, ...p, contact_name: p.contact_name || '', payment_method: p.payment_method || '', notes: p.notes || '' })

  const owed = partners.reduce((sum, p) => sum + (+p.outstanding || 0), 0)

  return (
    <FinanceLayout
      title="Referral partners"
      onSynced={load}
      action={<button onClick={() => setEditing({ ...BLANK })} className={primaryButton}>+ Add partner</button>}
    >
      <ErrorNote>{error}</ErrorNote>
      <p className="mb-5 max-w-3xl text-sm text-white/40">
        Commissions PluggPress owes partners for sales they referred, worked out on the gross before payment fees.
        Pick a partner on an income transaction to add one. Unpaid commissions are taken off <span className="text-white/60">adjusted profit</span>;
        once you record a payout they become one expense, so they are never counted twice.
        {owed > 0 && <> Owed right now: <span className="font-semibold text-amber-400">{money(owed)}</span>.</>}
      </p>
      {loading ? (
        <p className="text-white/40 text-sm">Loading…</p>
      ) : partners.length === 0 ? (
        <div className="border border-white/10 rounded-2xl p-10 text-center">
          <p className="text-white/40 text-sm">No referral partners yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
            {partners.map((p) => (
              <ReferralPartnerCard
                key={p.id}
                p={p}
                selected={selected === p.id}
                onPayout={setPaying}
                onEdit={edit}
                onHistory={(x) => setSelected(selected === x.id ? null : x.id)}
              />
            ))}
          </div>
          {selected && <History partnerId={selected} version={version} onChanged={load} fail={fail} />}
        </div>
      )}

      {editing && (
        <PartnerModal
          data={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
          }}
          onUnauthorized={logout}
        />
      )}
      {paying && (
        <PayoutModal
          partner={paying}
          onClose={() => setPaying(null)}
          onSaved={() => {
            setPaying(null)
            setSelected(paying.id)
            load()
          }}
          onUnauthorized={logout}
        />
      )}
    </FinanceLayout>
  )
}
