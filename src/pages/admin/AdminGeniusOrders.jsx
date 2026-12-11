import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import AdminHeader, { ADMIN_CONTAINER } from './AdminHeader.jsx'
import { adminEmail, adminToken, useAdminLogout } from './adminAuth.js'
import { completePressApi, dateTime, money } from '../../lib/completePress.js'

// Genius orders: the Genius lyrics page of every Complete Press Bundle, with the
// bundle's parent order. Each of the three services (Cry808 article, ArtistHeat
// article, Genius page) is marked in progress / completed independently.
// The Cry808 and ArtistHeat submissions also appear in those sites' own dashboards.

const STATUS_LABEL = { pending: 'Pending', in_progress: 'In progress', completed: 'Completed' }
const STATUS_CLS = {
  pending: 'bg-white/5 text-white/50 border-white/10',
  in_progress: 'bg-sky-500/10 text-sky-300 border-sky-400/20',
  completed: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20',
}
const PAY_CLS = {
  paid: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20',
  pending: 'bg-amber-500/10 text-amber-300 border-amber-400/20',
  expired: 'bg-white/5 text-white/40 border-white/10',
  abandoned: 'bg-white/5 text-white/40 border-white/10',
}
const Badge = ({ cls, children }) => <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border ${cls}`}>{children}</span>

function Field({ label, children }) {
  if (children == null || children === '' || children === false) return null
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-white/35 mb-0.5">{label}</dt>
      <dd className="text-sm text-white/85 break-words">{children}</dd>
    </div>
  )
}
const ExtLink = ({ href }) => {
  const safe = /^https?:\/\//i.test(String(href || ''))
  return safe ? <a href={href} target="_blank" rel="noreferrer noopener" className="text-amber-400 hover:text-amber-300 break-all">{href}</a> : <span className="break-all">{href}</span>
}

function ServiceRow({ name, accent, status, url, completedAt, onSave, busy }) {
  const [s, setS] = useState(status)
  const [u, setU] = useState(url || '')
  useEffect(() => { setS(status); setU(url || '') }, [status, url])
  const dirty = s !== status || (u || '') !== (url || '')
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className={`text-sm font-semibold ${accent}`}>{name}</span>
        <div className="flex items-center gap-2">
          <Badge cls={STATUS_CLS[status]}>{STATUS_LABEL[status]}</Badge>
          {completedAt && <span className="text-[10px] text-white/30">{dateTime(completedAt)}</span>}
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <select value={s} onChange={(e) => setS(e.target.value)} disabled={busy} aria-label={`${name} status`}
          className="sm:w-40 px-3 py-2 bg-zinc-900 border border-white/10 rounded-lg text-sm text-white">
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input value={u} onChange={(e) => setU(e.target.value)} disabled={busy} placeholder="Published link (https://…)" aria-label={`${name} published link`}
          className="flex-1 min-w-0 px-3 py-2 bg-white/[0.04] border border-white/10 rounded-lg text-sm text-white placeholder-white/25 focus:outline-none focus:border-amber-400/50" />
        <button type="button" onClick={() => onSave(s, u)} disabled={busy || !dirty}
          className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black text-sm font-bold rounded-lg disabled:opacity-40 disabled:cursor-not-allowed">
          Save
        </button>
      </div>
    </div>
  )
}

export default function AdminGeniusOrders() {
  const navigate = useNavigate()
  const logout = useAdminLogout()
  const [orders, setOrders] = useState([])
  const [payment, setPayment] = useState('paid')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState('')

  const onErr = (err) => (err.status === 401 ? logout() : setError(err.message))

  const load = (opts = { payment, q }) => {
    setLoading(true)
    setError('')
    completePressApi.list(adminToken(), opts)
      .then((d) => setOrders(d.orders))
      .catch(onErr)
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (!adminToken()) { navigate('/admin/login'); return }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment])

  const open = async (id) => {
    setNotice(''); setCopied(false)
    try {
      const d = await completePressApi.get(adminToken(), id)
      setSelected(d.order)
      if (window.innerWidth < 1280) setTimeout(() => document.getElementById('order-detail')?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch (err) { onErr(err) }
  }

  const saveService = async (service, status, url) => {
    setBusy(true); setNotice('')
    try {
      const d = await completePressApi.setService(adminToken(), selected.id, service, { status, url })
      setSelected(d.order)
      setNotice('Saved')
      load()
    } catch (err) { err.status === 401 ? logout() : setNotice(err.message) }
    setBusy(false)
  }

  const verify = async () => {
    setBusy(true); setNotice('')
    try {
      const d = await completePressApi.verify(adminToken(), selected.id)
      setSelected(d.order)
      setNotice(`Stripe check: ${d.outcome.replace(/_/g, ' ')}`)
      load()
    } catch (err) { err.status === 401 ? logout() : setNotice(err.message) }
    setBusy(false)
  }

  const copyLyrics = async () => {
    try {
      await navigator.clipboard.writeText(selected.genius?.lyrics || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { setNotice('Copy failed: select the lyrics and copy manually') }
  }

  const g = selected?.genius || {}
  const links = selected ? [['Spotify', selected.spotify_url], ['Apple Music', selected.apple_music_url], ['YouTube', selected.youtube_url], ['SoundCloud', selected.soundcloud_url]].filter(([, u]) => u) : []

  return (
    <>
      <Helmet><title>Genius Orders — Admin — PluggPress</title></Helmet>
      <meta name="robots" content="noindex" />

      <div className="pp-admin min-h-screen bg-[#08080b] text-white">
        <AdminHeader email={adminEmail()} />

        <main className={`${ADMIN_CONTAINER} py-8 sm:py-10`}>
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Complete Press Bundle</p>
            <h1 className="text-2xl font-bold">Genius orders</h1>
            <p className="text-white/40 text-sm mt-1">
              Lyrics pages sold in the Complete Press Bundle ($15: Cry808 + ArtistHeat + Genius). The two articles also appear in the Cry808 and ArtistHeat dashboards.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 mb-5">
            <select value={payment} onChange={(e) => setPayment(e.target.value)} aria-label="Payment filter"
              className="sm:w-44 px-3 py-2 bg-zinc-900 border border-white/10 rounded-lg text-sm">
              <option value="paid">Paid</option>
              <option value="pending">Awaiting payment</option>
              <option value="expired">Expired</option>
              <option value="abandoned">Abandoned</option>
              <option value="all">All</option>
            </select>
            <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); load({ payment, q }) }}>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search artist, email or song"
                className="flex-1 min-w-0 px-3 py-2 bg-white/[0.04] border border-white/10 rounded-lg text-sm placeholder-white/25 focus:outline-none focus:border-amber-400/50" />
              <button className="px-4 py-2 border border-white/15 hover:border-white/30 rounded-lg text-sm">Search</button>
            </form>
          </div>

          {error && <p className="text-red-400 text-sm mb-4" role="alert">{error}</p>}

          <div className="grid xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 items-start">
            <section aria-label="Orders" className="rounded-xl border border-white/10 overflow-hidden">
              {loading ? (
                <p className="p-6 text-sm text-white/40">Loading…</p>
              ) : !orders.length ? (
                <p className="p-6 text-sm text-white/40">No orders here yet.</p>
              ) : (
                <ul className="divide-y divide-white/5">
                  {orders.map((o) => (
                    <li key={o.id}>
                      <button type="button" onClick={() => open(o.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-white/[0.03] transition-colors ${selected?.id === o.id ? 'bg-white/[0.05]' : ''}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{o.genius_artist} – {o.genius_song}</p>
                            <p className="text-xs text-white/40 truncate">{o.customer_name} · {o.customer_email}</p>
                          </div>
                          <span className="text-[11px] text-white/35 flex-shrink-0">#{o.id}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <Badge cls={PAY_CLS[o.payment_status]}>{o.payment_status}</Badge>
                          <Badge cls={STATUS_CLS[o.genius_status || 'pending']}>Genius: {STATUS_LABEL[o.genius_status || 'pending']}</Badge>
                          <Badge cls={STATUS_CLS[o.cry808_status]}>Cry808: {STATUS_LABEL[o.cry808_status]}</Badge>
                          <Badge cls={STATUS_CLS[o.artistheat_status]}>ArtistHeat: {STATUS_LABEL[o.artistheat_status]}</Badge>
                          <span className="text-[10px] text-white/30 ml-auto">{dateTime(o.paid_at || o.created_at)}</span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section id="order-detail" aria-label="Order detail" className="rounded-xl border border-white/10 p-4 sm:p-5 min-w-0">
              {!selected ? (
                <p className="text-sm text-white/40">Select an order to see the lyrics, credits and payment.</p>
              ) : (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-yellow-300/80 mb-1">Genius lyrics page</p>
                      <h2 className="text-xl font-bold break-words">{g.artist_name} – {g.song_title}</h2>
                      {g.featured_artists && <p className="text-sm text-white/50">feat. {g.featured_artists}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge cls={PAY_CLS[selected.payment_status]}>{selected.payment_status}</Badge>
                      <button type="button" onClick={verify} disabled={busy} className="text-xs px-3 py-1.5 border border-white/15 hover:border-white/30 rounded-lg disabled:opacity-40">
                        Re-check payment
                      </button>
                    </div>
                  </div>
                  {notice && <p className="text-xs text-amber-300" role="status">{notice}</p>}

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2">Fulfillment</h3>
                    <div className="space-y-2">
                      <ServiceRow name="Genius lyrics page" accent="text-yellow-300" status={g.fulfillment_status || 'pending'} url={g.genius_url} completedAt={g.completed_at} busy={busy}
                        onSave={(s, u) => saveService('genius', s, u)} />
                      <ServiceRow name="Cry808 article" accent="text-purple-400" status={selected.cry808_status} url={selected.cry808_url} completedAt={selected.cry808_completed_at} busy={busy}
                        onSave={(s, u) => saveService('cry808', s, u)} />
                      <ServiceRow name="ArtistHeat article" accent="text-red-400" status={selected.artistheat_status} url={selected.artistheat_url} completedAt={selected.artistheat_completed_at} busy={busy}
                        onSave={(s, u) => saveService('artistheat', s, u)} />
                    </div>
                    {g.genius_url && <p className="text-xs text-white/50 mt-2">Published on Genius: <ExtLink href={g.genius_url} /></p>}
                  </div>

                  <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
                    <Field label="Customer">{selected.customer_name}</Field>
                    <Field label="Email"><a href={`mailto:${selected.customer_email}`} className="text-amber-400 hover:text-amber-300 break-all">{selected.customer_email}</a></Field>
                    <Field label="Order date">{dateTime(selected.created_at)}</Field>
                    <Field label="Paid">{selected.paid_at ? dateTime(selected.paid_at) : null}</Field>
                    <Field label="Song streaming link">{g.streaming_url && <ExtLink href={g.streaming_url} />}</Field>
                    <Field label="Genius artist profile">{g.genius_artist_url ? <ExtLink href={g.genius_artist_url} /> : 'None given (create or find one)'}</Field>
                    <Field label="Producers">{g.producer_credits}</Field>
                    <Field label="Release date">{g.release_date ? String(g.release_date).slice(0, 10) : null}</Field>
                    <Field label="Same song as the articles">{g.same_song_as_article ? 'Yes' : 'No'}</Field>
                    <Field label="Instagram">{selected.instagram_url}</Field>
                  </dl>
                  {g.additional_info && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-1">Additional credits / info</h3>
                      <p className="text-sm text-white/80 whitespace-pre-wrap break-words">{g.additional_info}</p>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-white/50">Complete lyrics</h3>
                      <button type="button" onClick={copyLyrics} className="text-xs px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg">
                        {copied ? 'Copied ✓' : 'Copy lyrics'}
                      </button>
                    </div>
                    <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed text-white/85 bg-black/40 border border-white/10 rounded-lg p-4">{g.lyrics}</pre>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2">Artwork</h3>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {[['Genius page', g.artwork_url], ['Articles', selected.artwork_url]].map(([label, u]) => (
                        <div key={label} className="rounded-lg border border-white/10 p-2">
                          <p className="text-[10px] uppercase tracking-wider text-white/35 mb-1.5">{label}{label === 'Genius page' && !g.separate_artwork ? ' (reuses article art)' : ''}</p>
                          {u && /^https?:\/\//i.test(u)
                            ? <a href={u} target="_blank" rel="noreferrer noopener"><img src={u} alt={`${label} artwork`} className="w-full aspect-square object-cover rounded-md" /></a>
                            : <p className="text-xs text-white/30 py-6 text-center">No artwork uploaded</p>}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2">Articles (Cry808 + ArtistHeat)</h3>
                    <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 mb-3">
                      <Field label="Title">{selected.article_title}</Field>
                      <Field label="Genre">{selected.genre}</Field>
                      {links.map(([n, u]) => <Field key={n} label={n}><ExtLink href={u} /></Field>)}
                    </dl>
                    <p className="text-sm text-white/70 whitespace-pre-wrap break-words">{selected.article_content}</p>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2">Payment &amp; bundle order</h3>
                    <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
                      <Field label="Bundle price">{money(selected.subtotal_cents)}</Field>
                      <Field label="Sales tax (not revenue)">{money(selected.tax_cents)}</Field>
                      <Field label="Total charged">{money(selected.total_cents)}</Field>
                      <Field label="Stripe fee (split once)">{money(selected.fee_cents)}</Field>
                      <Field label="Bundle order">#{selected.id} · <span className="font-mono text-xs">{selected.bundle_ref}</span></Field>
                      <Field label="Cry808 submission">{selected.cry808_submission_id ? `#${selected.cry808_submission_id}` : '—'}</Field>
                      <Field label="ArtistHeat submission">#{selected.artistheat_submission_id}</Field>
                      <Field label="Stripe payment">{selected.stripe_payment_intent && <span className="font-mono text-xs break-all">{selected.stripe_payment_intent}</span>}</Field>
                      <Field label="Emails">{selected.emails_sent_at ? `Customer ✓ ${selected.owner_email_sent_at ? '· Internal ✓' : ''}` : 'Not sent yet'}</Field>
                      <Field label="Finance entry">{selected.finance_entry_id ? `#${selected.finance_entry_id} (PluggPress $5.00)` : 'Pending'}</Field>
                    </dl>
                  </div>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </>
  )
}
