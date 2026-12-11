import { useState, useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

// Complete Press Bundle: one form, one $15 (+ applicable tax) Stripe Checkout,
// three services -- a Cry808 article, an ArtistHeat article and a Genius lyrics page.
//   1. ArtistHeat API (ServerHeat) saves the pending ArtistHeat submission and
//      returns its id + the bundle reference.
//   2. PluggPress API (ServerPress) saves the pending parent order + the Genius
//      lyrics submission (lyrics stored exactly as typed).
//   3. Cry808 API (Server808) uploads the artwork once, saves the pending Cry808
//      submission and creates the single Checkout Session (Stripe Tax on top).
// Payment is verified server-side only (Stripe webhooks + PluggPress checking
// the session with Stripe); the success page just asks PluggPress for the status.
const CRY808_API_URL = import.meta.env.VITE_CRY808_API_URL
const ARTISTHEAT_API_URL = import.meta.env.VITE_ARTISTHEAT_API_URL
const PLUGGPRESS_API_URL = import.meta.env.VITE_API_URL
const PENDING_KEY = 'pluggpress_complete_press_pending_submission'
const PATH = '/submit-complete-press'

const inputCls = 'w-full px-4 py-3 bg-white/[0.04] border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-amber-400/50 transition-colors rounded-lg'
const labelCls = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-2'
const optional = <span className="text-white/30 normal-case font-normal">(optional)</span>
const required = <span className="text-red-400">*</span>
const LINK_KEYS = ['spotifyUrl', 'appleMusicUrl', 'youtubeUrl', 'soundcloudUrl']

function Check() {
  return (
    <svg className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  )
}

// First readable message from any of the three APIs' error shapes.
async function errorMessage(r, fallback) {
  try {
    if (r.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
    const d = await r.json()
    if (Array.isArray(d.errors) && d.errors[0]?.msg) return d.errors[0].msg
    const fieldErrors = d.details?.fieldErrors && Object.values(d.details.fieldErrors).flat()
    if (fieldErrors?.length) return fieldErrors[0]
    return d.message || d.error || fallback
  } catch {
    return fallback
  }
}

const isUrl = (v) => /^https?:\/\/\S+$/i.test(String(v || '').trim())

/** Client-side checks (the APIs check everything again). Exported for tests. */
export function validateCompletePress(form, genius) {
  const e = {}
  if (!form.artistName.trim()) e.artistName = 'Required'
  if (!form.email.trim()) e.email = 'Required'
  else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email'
  if (!form.title.trim()) e.title = 'Required'
  if (!form.content.trim()) e.content = 'Required'
  else if (form.content.trim().length < 50) e.content = 'At least 50 characters'
  const links = LINK_KEYS.filter((k) => form[k].trim())
  if (!links.length) e.links = 'At least one streaming link required'
  else if (links.some((k) => !isUrl(form[k]))) e.links = 'Links must start with https://'
  if (!genius.sameSong) {
    if (!genius.songTitle.trim()) e.songTitle = 'Required'
    if (!genius.streamingUrl.trim()) e.streamingUrl = 'Required'
  }
  if (genius.streamingUrl.trim() && !isUrl(genius.streamingUrl)) e.streamingUrl = 'Link must start with https://'
  if (genius.geniusArtistUrl.trim() && !isUrl(genius.geniusArtistUrl)) e.geniusArtistUrl = 'Link must start with https://'
  if (!genius.lyrics.trim()) e.lyrics = 'Paste the complete lyrics'
  else if (genius.lyrics.length > 50000) e.lyrics = 'Lyrics are too long (max 50,000 characters)'
  if (genius.separateArtwork && !genius.image) e.geniusImage = 'Add the Genius cover art, or untick the option to reuse the article artwork'
  return e
}

/** The JSON body for the PluggPress order (lyrics passed through untouched). Exported for tests. */
export function orderBody(form, genius, { bundleRef, submissionId }) {
  const firstLink = LINK_KEYS.map((k) => form[k].trim()).find(Boolean) || ''
  return {
    bundle_ref: bundleRef,
    artistheat_submission_id: submissionId,
    artist_name: form.artistName, email: form.email, title: form.title, content: form.content,
    genre: form.genre, instagram_url: form.instagramUrl,
    youtube_url: form.youtubeUrl, spotify_url: form.spotifyUrl, soundcloud_url: form.soundcloudUrl, apple_music_url: form.appleMusicUrl,
    genius: {
      artist_name: genius.artistName.trim() || form.artistName,
      same_song_as_article: genius.sameSong,
      song_title: genius.sameSong ? form.title : genius.songTitle,
      streaming_url: genius.sameSong ? (genius.streamingUrl.trim() || firstLink) : genius.streamingUrl,
      featured_artists: genius.featuredArtists, producer_credits: genius.producerCredits, release_date: genius.releaseDate,
      genius_artist_url: genius.geniusArtistUrl, lyrics: genius.lyrics, additional_info: genius.additionalInfo,
      separate_artwork: genius.separateArtwork,
    },
  }
}

const EMPTY_FORM = {
  artistName: '', email: '', title: '', genre: '', instagramUrl: '',
  content: '', youtubeUrl: '', spotifyUrl: '', soundcloudUrl: '', appleMusicUrl: '',
  image: null,
}
const EMPTY_GENIUS = {
  artistName: '', artistNameEdited: false, sameSong: true, songTitle: '', streamingUrl: '',
  featuredArtists: '', producerCredits: '', releaseDate: '', geniusArtistUrl: '',
  lyrics: '', additionalInfo: '', separateArtwork: false, image: null,
}

function ImageField({ id, label, hint, preview, onPick, onClear, error, disabled }) {
  return (
    <div>
      <label className={labelCls} htmlFor={id}>{label} <span className="text-white/30 normal-case font-normal">{hint}</span></label>
      {preview ? (
        <div className="relative">
          <img src={preview} alt="Preview" className="w-full h-44 object-cover rounded-lg border border-white/10" />
          <button type="button" onClick={onClear} aria-label="Remove image"
            className="absolute top-2 right-2 bg-black/70 hover:bg-red-900/80 text-white w-7 h-7 flex items-center justify-center text-xs rounded-md border border-white/20 transition-colors">
            ✕
          </button>
        </div>
      ) : (
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={onPick} disabled={disabled}
          className={`${inputCls} file:mr-3 file:py-1 file:px-3 file:border-0 file:rounded file:bg-white/[0.08] file:text-white/60 file:text-xs file:cursor-pointer`} />
      )}
      {error && <p className="text-red-400 text-xs mt-1.5" data-error="true">{error}</p>}
    </div>
  )
}

export default function SubmitCompletePress() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [genius, setGenius] = useState(EMPTY_GENIUS)
  const [imagePreview, setImagePreview] = useState(null)
  const [geniusPreview, setGeniusPreview] = useState(null)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('form') // form | success
  const [payment, setPayment] = useState('checking') // checking | paid | processing | expired | unverified
  const [canceled, setCanceled] = useState(false)
  const [serverError, setServerError] = useState('')
  const [confirmedEmail, setConfirmedEmail] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    const sessionId = params.get('session_id')
    const saved = sessionStorage.getItem(PENDING_KEY)
    if (checkout === 'success') {
      try { setConfirmedEmail(JSON.parse(saved || '{}').form?.email || '') } catch { /* ignore */ }
      sessionStorage.removeItem(PENDING_KEY)
      setStatus('success')
      window.history.replaceState({}, '', PATH)
      confirmPayment(sessionId)
    } else if (checkout === 'canceled') {
      if (saved) {
        try {
          const d = JSON.parse(saved)
          setForm((p) => ({ ...p, ...d.form }))
          setGenius((p) => ({ ...p, ...d.genius }))
        } catch { /* ignore */ }
      }
      setCanceled(true)
      window.history.replaceState({}, '', PATH)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Asks PluggPress to verify the session WITH STRIPE. A few retries cover the
  // seconds between the redirect and Stripe finishing the payment.
  async function confirmPayment(sessionId) {
    if (!sessionId) { setPayment('processing'); return }
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const r = await fetch(`${PLUGGPRESS_API_URL}/api/complete-press/confirm`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: sessionId }),
        })
        const d = r.ok ? await r.json() : {}
        if (d.status === 'paid' || d.status === 'expired' || d.status === 'unverified') { setPayment(d.status); return }
      } catch { /* network: retry */ }
      await new Promise((res) => setTimeout(res, 2000 + attempt * 1500))
    }
    setPayment('processing')
  }

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }))
    if (errors[k] || (LINK_KEYS.includes(k) && errors.links)) setErrors((p) => ({ ...p, [k]: undefined, links: LINK_KEYS.includes(k) ? undefined : p.links }))
  }
  const handle = (e) => set(e.target.name, e.target.value)
  const setG = (k, v) => {
    setGenius((p) => ({ ...p, [k]: v, ...(k === 'artistName' ? { artistNameEdited: true } : {}) }))
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }))
  }
  // The Genius artist name follows the article's until it is edited.
  const geniusArtist = genius.artistNameEdited ? genius.artistName : form.artistName

  const pickImage = (onOk, errKey) => (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') { setErrors((p) => ({ ...p, [errKey]: 'Images only (JPG, PNG, WebP…)' })); return }
    if (file.size > 5 * 1024 * 1024) { setErrors((p) => ({ ...p, [errKey]: 'Image must be under 5MB' })); return }
    setErrors((p) => ({ ...p, [errKey]: undefined }))
    const reader = new FileReader()
    reader.onloadend = () => onOk(file, reader.result)
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const g = { ...genius, artistName: geniusArtist }
    const found = validateCompletePress(form, g)
    setErrors(found)
    if (Object.keys(found).length) {
      const first = document.querySelector('[data-error="true"]')
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setIsLoading(true)
    setServerError('')
    try {
      const { image, ...fields } = form

      // 1. ArtistHeat submission (pending) + bundle reference
      const r1 = await fetch(`${ARTISTHEAT_API_URL}/api/bundles/complete-press`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
      })
      if (!r1.ok) throw new Error(await errorMessage(r1, 'Failed to start checkout. Please try again.'))
      const { submissionId, bundleRef } = await r1.json()

      // 2. PluggPress parent order + Genius lyrics submission (pending)
      const r2 = await fetch(`${PLUGGPRESS_API_URL}/api/complete-press/orders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderBody(form, g, { bundleRef, submissionId })),
      })
      if (!r2.ok) throw new Error(await errorMessage(r2, 'Failed to start checkout. Please try again.'))
      const { orderId } = await r2.json()

      // 3. Cry808 submission (pending) + artwork upload + the ONE checkout
      const fd = new FormData()
      fd.append('artist_name', fields.artistName)
      fd.append('email', fields.email)
      fd.append('title', fields.title)
      fd.append('content', fields.content)
      if (fields.genre) fd.append('genre', fields.genre)
      if (fields.instagramUrl) fd.append('instagram_url', fields.instagramUrl)
      if (fields.youtubeUrl) fd.append('youtube_url', fields.youtubeUrl)
      if (fields.spotifyUrl) fd.append('spotify_url', fields.spotifyUrl)
      if (fields.soundcloudUrl) fd.append('soundcloud_url', fields.soundcloudUrl)
      if (fields.appleMusicUrl) fd.append('apple_music_url', fields.appleMusicUrl)
      if (image) fd.append('image', image)
      if (g.separateArtwork && g.image) fd.append('genius_image', g.image)
      fd.append('bundle_ref', bundleRef)
      fd.append('artistheat_submission_id', submissionId)
      fd.append('pluggpress_order_id', orderId)

      const r3 = await fetch(`${CRY808_API_URL}/api/bundles/complete-press/checkout`, { method: 'POST', body: fd })
      if (!r3.ok) throw new Error(await errorMessage(r3, 'Failed to start checkout. Please try again.'))
      const { url } = await r3.json()
      if (!url) throw new Error('Failed to start checkout. Please try again.')

      // Text only (files can't be stored): restored if the customer cancels at Stripe.
      // eslint-disable-next-line no-unused-vars
      const { image: _gi, ...geniusText } = genius
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ form: fields, genius: geniusText }))
      window.location.href = url
      return
    } catch (err) {
      setServerError(err instanceof TypeError ? 'Network error. Please try again.' : err.message)
    }
    setIsLoading(false)
  }

  const noindex = <meta name="robots" content="noindex, nofollow" />

  if (status === 'success') {
    const paid = payment === 'paid'
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
        <Helmet><title>Complete Press Bundle Confirmed — PluggPress</title></Helmet>
        {noindex}
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full text-center">
            <div className="text-6xl mb-6">{payment === 'expired' ? '⏳' : '📰'}</div>
            {payment === 'checking' && (
              <>
                <h1 className="text-3xl font-extrabold tracking-tight mb-3">Confirming your payment…</h1>
                <p className="text-white/50 text-sm leading-relaxed mb-10">This only takes a few seconds.</p>
              </>
            )}
            {(paid || payment === 'processing' || payment === 'unverified') && (
              <>
                <h1 className="text-3xl font-extrabold tracking-tight mb-3">{paid ? 'Payment received!' : 'Thanks! We’re finishing up.'}</h1>
                <p className="text-white/50 text-sm leading-relaxed mb-2">
                  {paid
                    ? <>Your Complete Press Bundle is in the queue: an article on <span className="text-purple-400 font-semibold">Cry808</span>, an article on <span className="text-red-400 font-semibold">ArtistHeat</span> and your <span className="text-yellow-300 font-semibold">Genius</span> lyrics page.</>
                    : 'Stripe is still confirming your payment. You will receive one confirmation email as soon as it is done. No need to pay again.'}
                </p>
                <p className="text-white/30 text-xs mb-10">
                  {confirmedEmail
                    ? <>Confirmation {paid ? 'sent' : 'will be sent'} to <span className="text-white/50">{confirmedEmail}</span></>
                    : `A confirmation email is ${paid ? 'on its way' : 'coming'}.`}
                </p>
              </>
            )}
            {payment === 'expired' && (
              <>
                <h1 className="text-3xl font-extrabold tracking-tight mb-3">This checkout expired</h1>
                <p className="text-white/50 text-sm leading-relaxed mb-10">You weren't charged. Please submit the form again to start a new checkout.</p>
              </>
            )}
            <a href={payment === 'expired' ? PATH : '/'} className="inline-block px-8 py-3 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors">
              {payment === 'expired' ? 'Start again →' : '← Back to PluggPress'}
            </a>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  const err = (k) => errors[k] && <p className="text-red-400 text-xs mt-1.5" data-error="true">{errors[k]}</p>
  const lyricLines = genius.lyrics ? genius.lyrics.split('\n').length : 0

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <Helmet>
        <title>Complete Press Bundle: Cry808 + ArtistHeat + Genius — PluggPress</title>
        <meta name="description" content="A Cry808 article, an ArtistHeat article and a Genius lyrics page with one form and one $15 payment, handled securely through Stripe." />
      </Helmet>
      {/* Unlisted product: never indexed. A plain <meta> (React 19 hoists it into <head>);
          react-helmet-async drops <meta> under React 19. nginx also sends X-Robots-Tag. */}
      {noindex}
      <Navbar />

      <div className="flex-1 max-w-2xl mx-auto px-6 py-10 w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Cry808 + ArtistHeat + Genius · Bundle</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">Complete Press Bundle</h1>
        <p className="text-white/50 text-sm mb-6">
          An article on Cry808, an article on ArtistHeat and a Genius lyrics page. Fill this out once, pay once with Stripe.
        </p>

        <div className="px-5 py-3.5 mb-6 border border-amber-500/25 bg-amber-950/10 rounded-lg">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
            <span className="text-sm font-bold text-white">📰 Complete Press</span>
            <span className="text-sm"><span className="font-bold text-amber-400">$15</span> <span className="text-white/40 text-xs">USD + applicable tax</span></span>
          </div>
          <ul className="grid sm:grid-cols-3 gap-x-4 gap-y-1 text-xs text-white/40">
            <li className="flex items-start gap-1.5"><Check /><span><span className="text-purple-400">Cry808</span> article</span></li>
            <li className="flex items-start gap-1.5"><Check /><span><span className="text-red-400">ArtistHeat</span> article</span></li>
            <li className="flex items-start gap-1.5"><Check /><span><span className="text-yellow-300">Genius</span> lyrics page</span></li>
          </ul>
        </div>

        {canceled && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 mb-5 border border-amber-500/25 bg-amber-950/10 text-amber-200/70 text-xs rounded-lg">
            <span>Payment canceled — you weren't charged. Your details are still here; re-add your cover art if you had one.</span>
            <button type="button" onClick={() => setCanceled(false)} className="text-amber-200/40 hover:text-amber-200/80 flex-shrink-0" aria-label="Dismiss">✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <h2 className="text-sm font-bold text-white/80 pt-1">1 · Your articles <span className="text-white/30 font-normal">(Cry808 + ArtistHeat)</span></h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="cp-artist">Artist Name {required}</label>
              <input id="cp-artist" name="artistName" value={form.artistName} onChange={handle} placeholder="Your artist name" className={inputCls} disabled={isLoading} />
              {err('artistName')}
            </div>
            <div>
              <label className={labelCls} htmlFor="cp-email">Email {required}</label>
              <input id="cp-email" name="email" type="email" value={form.email} onChange={handle} placeholder="your@email.com" className={inputCls} disabled={isLoading} />
              {err('email')}
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="cp-title">Song / Project Title {required}</label>
            <input id="cp-title" name="title" value={form.title} onChange={handle} placeholder="Name of your song, EP, or album" className={inputCls} disabled={isLoading} />
            {err('title')}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="cp-genre">Genre {optional}</label>
              <input id="cp-genre" name="genre" value={form.genre} onChange={handle} placeholder="e.g. R&B, Afrobeats, Hip-Hop" className={inputCls} disabled={isLoading} />
            </div>
            <div>
              <label className={labelCls} htmlFor="cp-ig">Instagram {optional}</label>
              <input id="cp-ig" name="instagramUrl" value={form.instagramUrl} onChange={handle} placeholder="@yourhandle" className={inputCls} disabled={isLoading} />
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="cp-content">About Your Sound {required}</label>
            <textarea id="cp-content" name="content" value={form.content} onChange={handle} rows={5}
              placeholder="Tell us about your music, your style, your story. We use this for both articles. (min 50 chars)"
              className={`${inputCls} resize-none`} disabled={isLoading} />
            <div className="flex justify-between items-center mt-1.5">
              {errors.content ? <p className="text-red-400 text-xs" data-error="true">{errors.content}</p> : <span className="text-[10px] text-white/25">min 50 chars</span>}
              <span className={`text-[10px] font-mono ${form.content.trim().length >= 50 ? 'text-amber-400' : 'text-white/25'}`}>{form.content.length}</span>
            </div>
          </div>

          <div>
            <label className={labelCls}>Streaming Links {required} <span className="text-white/30 normal-case font-normal">(at least one)</span></label>
            {errors.links && <p className="text-red-400 text-xs mb-2" data-error="true">{errors.links}</p>}
            <div className="space-y-2.5">
              {[
                ['spotifyUrl', '🎵', 'Spotify', 'https://open.spotify.com/track/...'],
                ['youtubeUrl', '▶️', 'YouTube', 'https://youtube.com/watch?v=...'],
                ['appleMusicUrl', '🍎', 'Apple Music', 'https://music.apple.com/...'],
                ['soundcloudUrl', '☁️', 'SoundCloud', 'https://soundcloud.com/...'],
              ].map(([key, emoji, label, ph]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="text-base w-7 flex-shrink-0 text-center select-none">{emoji}</span>
                  <input name={key} type="url" value={form[key]} onChange={handle} placeholder={`${label} — ${ph}`} aria-label={label}
                    className="flex-1 min-w-0 px-3 py-2.5 bg-white/[0.04] border border-white/10 text-white text-xs placeholder-white/25 focus:outline-none focus:border-amber-400/50 rounded-lg transition-colors" disabled={isLoading} />
                </div>
              ))}
            </div>
          </div>

          <ImageField id="cp-image" label="Cover Art" hint="(optional · max 5MB · used for both articles)" preview={imagePreview} disabled={isLoading}
            onPick={pickImage((file, url) => { set('image', file); setImagePreview(url) }, 'image')}
            onClear={() => { set('image', null); setImagePreview(null) }} error={errors.image} />

          {/* ── Genius ─────────────────────────────────────────────────────── */}
          <div className="pt-4 mt-2 border-t border-white/10">
            <h2 className="text-sm font-bold text-white/80 mb-3">2 · Genius Lyrics Submission</h2>
            <div className="px-4 py-3 mb-5 rounded-lg border border-yellow-300/20 bg-yellow-300/[0.04] text-xs text-white/60 leading-relaxed">
              <p className="font-semibold text-yellow-200/90 mb-1">How it works</p>
              You provide the <strong className="text-white/80">complete lyrics</strong>. PluggPress handles the rest: formatting them for Genius, adding the
              artwork and credits, publishing the page and linking it to your Genius artist profile.
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="cp-g-artist">Artist Name {required}</label>
              <input id="cp-g-artist" value={geniusArtist} onChange={(e) => setG('artistName', e.target.value)} placeholder="Filled in from your article details" className={inputCls} disabled={isLoading} />
              {!genius.artistNameEdited && form.artistName && <p className="text-[10px] text-white/30 mt-1.5">Auto-filled from above. Edit if different on Genius.</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="cp-g-feat">Featured Artists {optional}</label>
              <input id="cp-g-feat" value={genius.featuredArtists} onChange={(e) => setG('featuredArtists', e.target.value)} placeholder="e.g. Artist A, Artist B" className={inputCls} disabled={isLoading} />
            </div>
          </div>

          <label className="flex items-start gap-3 text-sm text-white/70 cursor-pointer select-none">
            <input type="checkbox" checked={genius.sameSong} onChange={(e) => setG('sameSong', e.target.checked)} disabled={isLoading}
              className="mt-0.5 h-4 w-4 accent-amber-400" />
            <span>The Genius page is for <strong className="text-white">the same song</strong> as the articles <span className="text-white/35">(reuse the title and streaming link)</span></span>
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="cp-g-song">Song Title {required}</label>
              <input id="cp-g-song" value={genius.sameSong ? form.title : genius.songTitle} onChange={(e) => setG('songTitle', e.target.value)}
                readOnly={genius.sameSong} placeholder={genius.sameSong ? 'Same as the article title' : 'Exact song title'}
                className={`${inputCls} ${genius.sameSong ? 'opacity-60' : ''}`} disabled={isLoading} />
              {err('songTitle')}
            </div>
            <div>
              <label className={labelCls} htmlFor="cp-g-stream">Song Streaming Link {genius.sameSong ? optional : required}</label>
              <input id="cp-g-stream" type="url" value={genius.streamingUrl} onChange={(e) => setG('streamingUrl', e.target.value)}
                placeholder={genius.sameSong ? 'Uses your first link above' : 'https://open.spotify.com/track/...'} className={inputCls} disabled={isLoading} />
              {err('streamingUrl')}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="cp-g-prod">Producer Credits {optional}</label>
              <input id="cp-g-prod" value={genius.producerCredits} onChange={(e) => setG('producerCredits', e.target.value)} placeholder="e.g. Prod. by …" className={inputCls} disabled={isLoading} />
            </div>
            <div>
              <label className={labelCls} htmlFor="cp-g-date">Release Date {optional}</label>
              <input id="cp-g-date" type="date" value={genius.releaseDate} onChange={(e) => setG('releaseDate', e.target.value)} className={`${inputCls} [color-scheme:dark]`} disabled={isLoading} />
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="cp-g-profile">Existing Genius Artist Profile {optional}</label>
            <input id="cp-g-profile" type="url" value={genius.geniusArtistUrl} onChange={(e) => setG('geniusArtistUrl', e.target.value)} placeholder="https://genius.com/artists/..." className={inputCls} disabled={isLoading} />
            {err('geniusArtistUrl')}
          </div>

          <div>
            <label className={labelCls} htmlFor="cp-g-lyrics">Complete Lyrics {required}</label>
            <textarea id="cp-g-lyrics" value={genius.lyrics} onChange={(e) => setG('lyrics', e.target.value)} rows={16} spellCheck={false}
              placeholder={'Paste the complete lyrics exactly as they should appear, e.g.\n\n[Intro]\n…\n\n[Verse 1]\n…\n\n[Chorus]\n…'}
              className={`${inputCls} font-mono text-[13px] leading-relaxed whitespace-pre-wrap resize-y min-h-[18rem]`} disabled={isLoading} />
            <div className="flex justify-between items-center mt-1.5">
              {errors.lyrics ? <p className="text-red-400 text-xs" data-error="true">{errors.lyrics}</p> : <span className="text-[10px] text-white/25">Line breaks, spacing and [Section] headers are kept exactly as typed.</span>}
              <span className="text-[10px] font-mono text-white/25 flex-shrink-0 ml-3">{lyricLines} lines</span>
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="cp-g-info">Additional Credits or Information {optional}</label>
            <textarea id="cp-g-info" value={genius.additionalInfo} onChange={(e) => setG('additionalInfo', e.target.value)} rows={3}
              placeholder="Writers, engineers, label, samples, anything else Genius should show"
              className={`${inputCls} resize-y`} disabled={isLoading} />
          </div>

          <label className="flex items-start gap-3 text-sm text-white/70 cursor-pointer select-none">
            <input type="checkbox" checked={genius.separateArtwork} onChange={(e) => setG('separateArtwork', e.target.checked)} disabled={isLoading}
              className="mt-0.5 h-4 w-4 accent-amber-400" />
            <span>Use <strong className="text-white">different cover art</strong> for the Genius page <span className="text-white/35">(otherwise the article cover art is reused)</span></span>
          </label>
          {genius.separateArtwork && (
            <ImageField id="cp-g-image" label="Genius Cover Art" hint="(max 5MB)" preview={geniusPreview} disabled={isLoading}
              onPick={pickImage((file, url) => { setG('image', file); setGeniusPreview(url) }, 'geniusImage')}
              onClear={() => { setG('image', null); setGeniusPreview(null) }} error={errors.geniusImage} />
          )}

          {serverError && <p className="text-red-400 text-sm" role="alert">{serverError}</p>}

          <button type="submit" disabled={isLoading}
            className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {isLoading ? 'Redirecting to secure checkout…' : 'Pay $15 & Submit All Three →'}
          </button>
          <p className="text-center text-white/25 text-[10px]">
            One secure payment via Stripe covers all three services. Applicable sales tax is added at checkout. Non-refundable regardless of outcome.
          </p>
        </form>
      </div>

      <Footer />
    </div>
  )
}
