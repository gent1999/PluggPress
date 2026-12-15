import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FinanceLayout, { BusinessBadge, BusinessPicker, ErrorNote, Panel, primaryButton } from './FinanceLayout.jsx'
import TransactionModal from './TransactionModal.jsx'
import { adminToken, useAdminLogout } from '../adminAuth.js'
import { businessLabel, financeApi, money, shortDate } from '../../../lib/finance.js'
import useElementWidth from '../../../lib/useElementWidth.js'

const KIND = {
  income: { sign: '+', color: 'text-emerald-400' },
  expense: { sign: '−', color: 'text-red-400' },
  payout: { sign: '', color: 'text-purple-400' },
  acquisition: { sign: '−', color: 'text-slate-300' },
}
const kindOf = (t) => (t.kind === 'expense' && t.category === 'acquisition' ? 'acquisition' : t.kind)

function Kpi({ label, value, tone = 'text-white', primary = false }) {
  return (
    <div className={`border rounded-xl p-4 bg-white/[0.02] ${primary ? 'border-amber-400/40' : 'border-white/10'}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">{label}</p>
      <p className={`mt-1.5 font-extrabold ${primary ? 'text-3xl' : 'text-2xl'} ${tone}`}>{value}</p>
    </div>
  )
}

const signed = (n) => `${+n < 0 ? '−' : ''}${money(Math.abs(n))}`
const tone = (n) => (+n >= 0 ? 'text-emerald-400' : 'text-red-400')

// Acquisitions (buying a site/brand) are not a series: one big purchase would
// flatten every normal month. Each is a faded dashed vertical line with a hollow
// "ghost" point at the top; the Y scale uses revenue + operating expenses only.
const ACQ = '#94a3b8' // slate-400, drawn faded
const ymdLabel = (ymd) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

// Revenue (net) vs operating expenses per month; hover a month for its numbers.
function MonthlyChart({ data, acquisitions = [], range, years, onRange }) {
  const [hovered, setHovered] = useState(null)
  // Drawn at its real width, and taller on big screens (text stays the same size).
  const [boxRef, boxWidth] = useElementWidth(640)
  const W = Math.max(300, boxWidth), H = W >= 1000 ? 360 : W >= 700 ? 290 : 232, L = 56, R = 12, T = 28, B = 28
  const pw = W - L - R, ph = H - T - B
  const max = Math.max(1, ...data.flatMap((m) => [m.revenue, m.expenses]))
  const div = Math.max(data.length - 1, 1)
  const pts = (key) => data.map((m, i) => [L + (i / div) * pw, T + ph - (Math.max(0, m[key]) / max) * ph])
  const path = (p) => p.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ')
  const rev = pts('revenue')
  const exp = pts('expenses')
  // Month labels need ~40px each; on narrow screens show every 2nd/3rd one.
  const labelStep = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(pw / 40))))
  const acqByMonth = acquisitions.reduce((m, a) => ({ ...m, [a.month]: [...(m[a.month] || []), a] }), {})

  return (
    <Panel
      title="Monthly overview"
      right={
        <select
          value={range}
          onChange={(e) => onRange(e.target.value)}
          className="bg-transparent border border-white/10 rounded-lg px-2 py-1 text-xs text-white/70 outline-none [color-scheme:dark]"
        >
          <option value="last12" className="bg-[#111]">Last 12 months</option>
          {years.map((y) => (
            <option key={y} value={y} className="bg-[#111]">{y}</option>
          ))}
        </select>
      }
    >
      {data.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-white/30">Loading…</p>
      ) : (
        <div className="relative px-3 pt-4 pb-3">
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-[11px] text-white/40">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />Revenue</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-red-400/80" />Expenses</span>
            <span className="flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden="true">
                <line x1="6" y1="5" x2="6" y2="12" stroke={ACQ} strokeOpacity=".55" strokeDasharray="2 2" />
                <circle cx="6" cy="4" r="3" fill="#08080b" stroke={ACQ} strokeOpacity=".8" strokeWidth="1.25" />
              </svg>
              Acquisition
            </span>
          </div>
          <div ref={boxRef}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" style={{ height: H }} role="img" aria-label="Revenue and expenses by month">
            <defs>
              <linearGradient id="ppFinLine" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="55%" stopColor="#c084fc" />
                <stop offset="100%" stopColor="#fbbf24" />
              </linearGradient>
              <linearGradient id="ppFinArea" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((r) => {
              const y = T + ph - r * ph
              return (
                <g key={r}>
                  <line x1={L} x2={W - R} y1={y} y2={y} stroke="rgba(255,255,255,.08)" />
                  <text x="0" y={y + 4} fill="rgba(255,255,255,.3)" fontSize="13">{`$${Math.round(max * r).toLocaleString()}`}</text>
                </g>
              )
            })}
            {data.map((m, i) => acqByMonth[m.month] && (
              <g key={`acq-${m.month}`} opacity={hovered === i ? 1 : 0.75}>
                <line x1={rev[i][0]} x2={rev[i][0]} y1={T - 6} y2={H - B} stroke={ACQ} strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="4 4" />
                {/* Just above the plot's top edge, so it never sits on a data point. */}
                <circle cx={rev[i][0]} cy={T - 12} r="5.5" fill="#08080b" stroke={ACQ} strokeOpacity=".8" strokeWidth="1.5">
                  <title>{acqByMonth[m.month].map((a) => `Acquisition: ${money(a.amount)} · ${a.name} · ${ymdLabel(a.date)}`).join('\n')}</title>
                </circle>
              </g>
            ))}
            <path d={`${path(rev)} L ${rev.at(-1)[0]} ${H - B} L ${rev[0][0]} ${H - B} Z`} fill="url(#ppFinArea)" />
            <path d={path(exp)} fill="none" stroke="#f87171" strokeWidth="1.5" strokeDasharray="3 3" />
            <path d={path(rev)} fill="none" stroke="url(#ppFinLine)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {rev.map(([x, y], i) => (
              <g key={data[i].month}>
                <circle cx={x} cy={y} r="4" fill="#08080b" stroke="#fbbf24" strokeWidth="2" />
                <rect
                  x={x - pw / div / 2}
                  y={T}
                  width={pw / div}
                  height={ph}
                  fill="transparent"
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                />
                {(data.length - 1 - i) % labelStep === 0 && (
                  <text x={x} y={H - 8} textAnchor="middle" fill="rgba(255,255,255,.4)" fontSize="13">{data[i].label}</text>
                )}
              </g>
            ))}
          </svg>
          </div>
          {hovered !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 whitespace-nowrap border border-white/10 rounded-lg bg-[#0d0d12]/95 px-3 py-2 text-xs shadow-xl"
              style={{ left: `${(rev[hovered][0] / W) * 100}%`, transform: 'translateX(-50%)' }}
            >
              <div className="text-white/50">{data[hovered].label} {data[hovered].year}</div>
              <div className="font-semibold text-emerald-400">{money(data[hovered].revenue)} revenue</div>
              <div className="text-red-400">{money(data[hovered].expenses)} expenses</div>
              {(acqByMonth[data[hovered].month] || []).map((a) => (
                <div key={`${a.business}-${a.id}`} className="mt-1.5 border-t border-white/10 pt-1.5">
                  <div className="font-semibold text-slate-300">{money(a.amount)} acquisition</div>
                  <div className="text-white/50">{a.name}{a.vendor ? ` (${a.vendor})` : ''} · {ymdLabel(a.date)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Panel>
  )
}

// Net revenue, expenses and profit per business (PluggPress + linked hubs).
function ByBusiness({ rows, onPick }) {
  return (
    <Panel title="By business">
      <div className={`grid grid-cols-1 ${rows.length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : rows.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-px bg-white/5`}>
        {rows.map((b) => (
          <button key={b.business} onClick={() => onPick(b.business)} className="bg-[#0b0b0e] px-4 py-3 text-left hover:bg-[#121216] transition-colors">
            <div className="mb-1 flex items-center justify-between gap-3">
              <span className="font-semibold">{b.label}</span>
              <span className={`font-extrabold ${tone(b.profit)}`}>{signed(b.profit)}</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/40">
              <span>Net <span className="text-emerald-400">{money(b.netRevenue)}</span></span>
              <span>Expenses <span className="text-red-400">{money(b.expenses)}</span></span>
              {b.acquisitions > 0 && <span>Acquisitions <span className="text-slate-300">{money(b.acquisitions)}</span></span>}
            </div>
          </button>
        ))}
      </div>
    </Panel>
  )
}

const BAR_COLORS = ['#fbbf24', '#c084fc', '#34d399', '#38bdf8', '#f87171', '#22d3ee']

function RevenueBySource({ sources }) {
  const ranked = sources.filter((s) => +s.lifetime_net > 0).sort((a, b) => b.lifetime_net - a.lifetime_net)
  const total = ranked.reduce((sum, s) => sum + +s.lifetime_net, 0) || 1
  return (
    <Panel title="Revenue by source" right={<Link to="/admin/finance/sources" className="text-xs text-amber-400 hover:text-amber-300">Sources →</Link>}>
      {ranked.length === 0 ? (
        <p className="px-4 py-6 text-sm text-white/30">No income logged yet.</p>
      ) : (
        <div className="divide-y divide-white/5">
          {ranked.map((s, i) => {
            const pct = Math.round((s.lifetime_net / total) * 100)
            return (
              <div key={s.id} className="px-4 py-3">
                <div className="mb-1.5 flex justify-between gap-3 text-sm">
                  <span className="font-medium">{s.name} <BusinessBadge business={s.business} className="ml-1" /></span>
                  <span className="text-white/60">{money(s.lifetime_net)} <span className="text-white/30">· {pct}%</span></span>
                </div>
                <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}

function Balances({ balances }) {
  return (
    <Panel title="Waiting for payout">
      {balances.length === 0 ? (
        <p className="px-4 py-6 text-sm text-white/30">Nothing waiting. Set a payout threshold on a source to track it here.</p>
      ) : (
        <div className="divide-y divide-white/5">
          {balances.map((p) => (
            <div key={p.sourceId} className="px-4 py-3">
              <div className="mb-1.5 flex justify-between gap-3 text-sm">
                <span className="font-medium">{p.sourceName} <BusinessBadge business={p.business} className="ml-1" /></span>
                <span>{money(p.pendingBalance)} <span className="text-white/30">/ {money(p.threshold)}</span></span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                <div className={`h-full rounded-full ${p.ready ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${p.progress}%` }} />
              </div>
              <p className="mt-1 text-xs text-white/40">{p.ready ? 'Ready to cash out' : `${money(p.remaining)} to go`}</p>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

// Money PluggPress OWES referral partners (the mirror image of "Waiting for payout").
function ReferralBalances({ partners, owed, adjustedProfit }) {
  const shown = partners.filter((p) => p.status === 'active' || p.outstanding > 0)
  if (shown.length === 0) return null
  return (
    <Panel title="Owed to referral partners" right={<Link to="/admin/finance/referrals" className="text-xs text-amber-400 hover:text-amber-300">Referrals →</Link>}>
      <div className="divide-y divide-white/5">
        {shown.map((p) => (
          <div key={p.id} className="px-4 py-3">
            <div className="mb-1.5 flex justify-between gap-3 text-sm">
              <span className="font-medium truncate">{p.name}</span>
              <span className="shrink-0 text-amber-400">{money(p.outstanding)} <span className="text-white/30">/ {money(p.min_payout)} min.</span></span>
            </div>
            <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
              <div className={`h-full rounded-full ${p.eligible ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${p.progress}%` }} />
            </div>
            <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-white/40">
              <span className={p.eligible ? 'text-emerald-400' : ''}>
                {p.eligible ? 'Ready to pay out' : p.outstanding > 0 ? `${money(p.remaining)} until minimum payout` : 'Nothing owed'}
              </span>
              <span>Referred {money(p.referred_gross)} · earned {money(p.lifetime_earned)} · paid {money(p.lifetime_paid)}</span>
            </div>
            {p.review_count > 0 && <p className="mt-1 text-xs text-orange-400">⚠ {p.review_count} to review</p>}
          </div>
        ))}
      </div>
      {owed > 0 && (
        <p className="border-t border-white/10 px-4 py-2.5 text-xs text-white/40">
          Adjusted profit after {money(owed)} owed: <span className={`font-semibold ${tone(adjustedProfit)}`}>{signed(adjustedProfit)}</span>
        </p>
      )}
    </Panel>
  )
}

function UpcomingCosts({ renewals }) {
  return (
    <Panel title="Upcoming costs (90 days)">
      {renewals.length === 0 ? (
        <p className="px-4 py-6 text-sm text-white/30">No renewals coming up.</p>
      ) : (
        <div className="divide-y divide-white/5">
          {renewals.slice(0, 6).map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div className="flex items-center gap-2">
                {r.daysUntil <= 14 && <span className="h-1.5 w-1.5 rounded-full bg-orange-400" title="Within 14 days" />}
                <div>
                  <div>{r.name} <BusinessBadge business={r.business} className="ml-1" /></div>
                  <div className="text-xs text-white/40">
                    {shortDate(r.renewalDate)} · {r.daysUntil === 0 ? 'today' : `in ${r.daysUntil} day${r.daysUntil === 1 ? '' : 's'}`}
                  </div>
                </div>
              </div>
              <span>{money(r.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

export default function FinanceOverview() {
  const logout = useAdminLogout()
  const [summary, setSummary] = useState(null)
  const [sources, setSources] = useState([])
  const [recent, setRecent] = useState([])
  const [trend, setTrend] = useState({ trend: [], availableYears: [] })
  const [range, setRange] = useState('last12')
  const [business, setBusiness] = useState('')
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  const fail = useCallback((err) => (err.status === 401 ? logout() : setError(err.message)), [logout])

  const load = useCallback(() => {
    const token = adminToken()
    if (!token) return
    Promise.all([financeApi.summary(token, business), financeApi.sources(token, business), financeApi.transactions(token, { limit: 10, business })])
      .then(([s, src, tx]) => {
        setSummary(s)
        setSources(src.sources)
        setRecent(tx.transactions)
        setError('')
      })
      .catch(fail)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business])

  useEffect(load, [load])

  useEffect(() => {
    const token = adminToken()
    if (!token) return
    financeApi.trend(token, range, business).then(setTrend).catch(fail)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, summary])

  const add = (
    <button onClick={() => setAdding(true)} className={primaryButton}>
      + Add transaction
    </button>
  )

  return (
    <FinanceLayout title="Overview" action={add} onSynced={load}>
      <ErrorNote>{error}</ErrorNote>
      {!summary ? (
        !error && <p className="text-white/40 text-sm">Loading…</p>
      ) : (
        <div className="space-y-4">
          {summary.byBusiness?.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <BusinessPicker value={business} onChange={setBusiness} />
              <span className="text-xs text-white/30">
                {business ? `Showing ${businessLabel(business)} only` : `Everything PluggPress owns, including ${new Intl.ListFormat('en', { type: 'conjunction' }).format(summary.byBusiness.filter((b) => b.business !== 'pluggpress').map((b) => b.label))}`}
              </span>
            </div>
          )}
          {/* Two rows of three on mid-size screens (room for a large profit figure); one row when wide. */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <Kpi label="Lifetime profit" value={signed(summary.lifetimeProfit)} tone={tone(summary.lifetimeProfit)} primary />
            </div>
            <Kpi label="Gross income" value={money(summary.totalGrossRevenue)} />
            <Kpi label="Net revenue" value={money(summary.totalNetRevenue)} tone="text-emerald-400" />
            {/* Lifetime profit includes acquisitions; "Expenses" is operating expenses only. */}
            <Kpi label="Expenses" value={money(summary.operatingExpenses)} tone="text-red-400" />
            <Kpi label="Acquisitions" value={money(summary.acquisitions)} tone="text-slate-300" />
            <div className="col-span-2 sm:col-span-1">
              <Kpi label="This month" value={signed(summary.currentMonthProfit)} tone={tone(summary.currentMonthProfit)} />
            </div>
          </div>
          <p className="text-xs text-white/30">
            This month: {money(summary.currentMonthRevenue)} net income (last month {money(summary.lastMonthRevenue)}), minus{' '}
            {money(summary.monthlyExpenses)} in monthly and yearly subscriptions spread per month. {money(summary.pendingRevenue)} of income is still marked pending.
            {summary.referralOwed > 0 && (
              <>
                {' '}Adjusted profit after {money(summary.referralOwed)} owed to referral partners:{' '}
                <span className={tone(summary.adjustedProfit)}>{signed(summary.adjustedProfit)}</span>.
              </>
            )}
          </p>

          {!business && summary.byBusiness?.length > 1 && <ByBusiness rows={summary.byBusiness} onPick={setBusiness} />}

          {/* Wide screens: left two thirds = chart, then payouts + upcoming costs;
              right third = revenue by source, then recent activity. */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
            <div className="min-w-0 xl:col-span-2 space-y-4">
              <MonthlyChart data={trend.trend} acquisitions={trend.acquisitions || []} range={range} years={trend.availableYears} onRange={setRange} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <Balances balances={summary.payoutProgressBySource.filter((p) => p.pendingBalance > 0)} />
                <UpcomingCosts renewals={summary.upcomingRenewals} />
                <ReferralBalances partners={summary.referralPartners || []} owed={summary.referralOwed || 0} adjustedProfit={summary.adjustedProfit} />
              </div>
            </div>
            <div className="min-w-0 space-y-4">
            <RevenueBySource sources={sources} />

          <Panel title="Recent activity" right={<Link to="/admin/finance/transactions" className="text-xs text-amber-400 hover:text-amber-300">View all →</Link>}>
            {recent.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-white/30">No transactions yet. Add your first one above.</p>
            ) : (
              <div className="divide-y divide-white/5">
                {recent.map((t) => (
                  <div key={`${t.kind}-${t.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="w-24 shrink-0 text-xs text-white/40">{shortDate(t.date)}</span>
                    <span className="hidden sm:block xl:hidden 2xl:block w-28 shrink-0 truncate text-white/60">{t.source_name}</span>
                    <span className="flex-1 truncate"><BusinessBadge business={t.business} className="mr-1.5" />{t.description}</span>
                    <span className={`shrink-0 font-semibold ${KIND[kindOf(t)].color}`}>
                      {KIND[kindOf(t)].sign}{money(Math.abs(t.amount))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
            </div>
          </div>
        </div>
      )}

      {adding && (
        <TransactionModal
          mode="add"
          kind="income"
          sources={sources}
          partners={summary?.referralPartners || []}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            load()
          }}
          onUnauthorized={logout}
        />
      )}
    </FinanceLayout>
  )
}
