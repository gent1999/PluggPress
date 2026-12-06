import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

// Cry808 Custom 1: reusable custom package, $5 through the existing Cry808
// Stripe price. One form -> Cry808 API (Server808) POST /api/packages/cry808-custom-1/checkout
// uploads the cover + up to 4 pictures, saves the pending submission and
// returns the Stripe Checkout URL. Only the Stripe webhook marks it paid.
// UNLISTED: reachable by its direct URL (and /bundles), never indexed.
const CRY808_API_URL = import.meta.env.VITE_CRY808_API_URL
const PENDING_KEY = 'pluggpress_cry808_custom_1_pending_submission'
const PATH = '/submit-cry808-custom-1'
const PRICE = '$5'
const MAX_PICTURES = 4
const MAX_SNIPPETS = 5
const MAX_BYTES = 5 * 1024 * 1024

export const CUSTOM_1_SERVICES = [
  'Cry808 custom article or artist interview',
  'Featured article placement at the top of the Cry808 homepage',
  'Custom Instagram promotional graphic',
  'Instagram collaboration post',
  'Article slides, artist pictures and optional music snippets',
]

const inputCls = 'w-full px-4 py-3 bg-white/[0.04] border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-amber-400/50 transition-colors rounded-lg'
const labelCls = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-2'
const fileCls = `${inputCls} file:mr-3 file:py-1 file:px-3 file:border-0 file:rounded file:bg-white/[0.08] file:text-white/60 file:text-xs file:cursor-pointer`
const optional = <span className="text-white/30 normal-case font-normal">(optional)</span>

// One random reference per checkout attempt: a retried request for the same
// attempt can never create a second order on the server.
const newOrderRef = () => {
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return 'c1_' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
}

function Check() {
  return (
    <svg className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  )
}

async function errorMessage(r, fallback) {
  try {
    if (r.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
    const d = await r.json()
    if (Array.isArray(d.errors) && d.errors[0]?.msg) return d.errors[0].msg
    return d.message || d.error || fallback
  } catch {
    return fallback
  }
}

const imageProblem = (file) => {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return 'Images only (JPG, PNG, WebP…)'
  if (file.size > MAX_BYTES) return 'Each image must be under 5MB'
  return null
}

const readPreview = (file) => new Promise((resolve) => {
  const reader = new FileReader()
  reader.onloadend = () => resolve(reader.result)
  reader.readAsDataURL(file)
})

const BLANK = {
  artistName: '', email: '', instagram: '',
  spotifyUrl: '', youtubeUrl: '', appleMusicUrl: '', soundcloudUrl: '',
  snippets: [''], details: '',
}

export default function SubmitCry808Custom1() {
  const [form, setForm] = useState(BLANK)
  const [cover, setCover] = useState(null)             // { file, preview }
  const [pictures, setPictures] = useState([])         // [{ file, preview }]
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('form')         // form | success
  const [canceled, setCanceled] = useState(false)
  const [serverError, setServerError] = useState('')
  const [confirmedEmail, setConfirmedEmail] = useState('')
  const orderRef = useRef(newOrderRef())

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    const saved = sessionStorage.getItem(PENDING_KEY)
    if (checkout === 'success') {
      try { setConfirmedEmail(JSON.parse(saved || '{}').email || '') } catch { /* ignore */ }
      sessionStorage.removeItem(PENDING_KEY)
      setStatus('success')
      window.history.replaceState({}, '', PATH)
    } else if (checkout === 'canceled') {
      if (saved) {
        try {
          const s = JSON.parse(saved)
          setForm((p) => ({ ...p, ...s, snippets: Array.isArray(s.snippets) && s.snippets.length ? s.snippets : [''] }))
        } catch { /* ignore */ }
      }
      setCanceled(true)
      window.history.replaceState({}, '', PATH)
    }
  }, [])

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }))
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }))
  }
  const handle = (e) => set(e.target.name, e.target.value)
  const linkChange = (e) => {
    set(e.target.name, e.target.value)
    if (errors.links) setErrors((p) => ({ ...p, links: undefined }))
  }

  const handleCover = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const problem = imageProblem(file)
    if (problem) { setErrors((p) => ({ ...p, cover: problem })); return }
    setErrors((p) => ({ ...p, cover: undefined }))
    setCover({ file, preview: await readPreview(file) })
  }

  const handlePictures = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const room = MAX_PICTURES - pictures.length
    const bad = files.map(imageProblem).find(Boolean)
    if (bad) { setErrors((p) => ({ ...p, pictures: bad })); return }
    if (files.length > room) { setErrors((p) => ({ ...p, pictures: `Up to ${MAX_PICTURES} additional pictures` })); return }
    setErrors((p) => ({ ...p, pictures: undefined }))
    const added = await Promise.all(files.map(async (file) => ({ file, preview: await readPreview(file) })))
    setPictures((p) => [...p, ...added].slice(0, MAX_PICTURES))
  }

  const setSnippet = (i, v) => {
    setForm((p) => ({ ...p, snippets: p.snippets.map((s, j) => (j === i ? v : s)) }))
    if (errors.snippets) setErrors((p) => ({ ...p, snippets: undefined }))
  }
  const addSnippet = () => setForm((p) => (p.snippets.length < MAX_SNIPPETS ? { ...p, snippets: [...p.snippets, ''] } : p))
  const removeSnippet = (i) => setForm((p) => {
    const next = p.snippets.filter((_, j) => j !== i)
    return { ...p, snippets: next.length ? next : [''] }
  })

  const validate = () => {
    const e = {}
    const isUrl = (v) => /^https?:\/\/\S+$/i.test(v.trim())
    if (!form.artistName.trim()) e.artistName = 'Required'
    if (!form.email.trim()) e.email = 'Required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email'
    if (!form.instagram.trim()) e.instagram = 'Required'
    const links = ['spotifyUrl', 'youtubeUrl', 'appleMusicUrl', 'soundcloudUrl'].filter((k) => form[k].trim())
    if (!links.length) e.links = 'At least one music link required'
    else if (links.some((k) => !isUrl(form[k]))) e.links = 'Links must start with https://'
    if (form.snippets.some((s) => s.trim() && !isUrl(s))) e.snippets = 'Snippet links must start with https://'
    if (!cover) e.cover = 'Cover artwork is required'
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) document.getElementById(`c1-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return !first
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isLoading || !validate()) return
    setIsLoading(true)
    setServerError('')
    try {
      const fd = new FormData()
      fd.append('artist_name', form.artistName.trim())
      fd.append('email', form.email.trim())
      fd.append('instagram_url', form.instagram.trim())
      if (form.spotifyUrl.trim()) fd.append('spotify_url', form.spotifyUrl.trim())
      if (form.youtubeUrl.trim()) fd.append('youtube_url', form.youtubeUrl.trim())
      if (form.appleMusicUrl.trim()) fd.append('apple_music_url', form.appleMusicUrl.trim())
      if (form.soundcloudUrl.trim()) fd.append('soundcloud_url', form.soundcloudUrl.trim())
      form.snippets.map((s) => s.trim()).filter(Boolean).forEach((s) => fd.append('snippet_urls', s))
      if (form.details.trim()) fd.append('content', form.details.trim())
      fd.append('order_ref', orderRef.current)
      fd.append('image', cover.file)
      pictures.forEach((p) => fd.append('additional_images', p.file))

      const r = await fetch(`${CRY808_API_URL}/api/packages/cry808-custom-1/checkout`, { method: 'POST', body: fd })
      if (!r.ok) throw new Error(await errorMessage(r, 'Failed to start checkout. Please try again.'))
      const { url } = await r.json()
      if (!url) throw new Error('Failed to start checkout. Please try again.')

      sessionStorage.setItem(PENDING_KEY, JSON.stringify(form))
      window.location.href = url
      return
    } catch (err) {
      setServerError(err instanceof TypeError ? 'Network error. Please try again.' : err.message)
    }
    orderRef.current = newOrderRef() // a failed attempt never blocks the next one
    setIsLoading(false)
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
        <Helmet>
          <title>Cry808 Custom 1 Confirmed — PluggPress</title>
        </Helmet>
        {/* Unlisted: never indexed. A plain <meta> (React 19 hoists it into <head>);
            react-helmet-async 2 drops <meta> tags under React 19. nginx also sends X-Robots-Tag. */}
        <meta name="robots" content="noindex, nofollow" />
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full text-center">
            <div className="text-6xl mb-6">⭐</div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3">Payment received!</h1>
            <p className="text-white/50 text-sm leading-relaxed mb-2">
              Your <span className="text-purple-400 font-semibold">Cry808 Custom 1</span> order is in. We'll review your music, pictures and notes and reach out if we need anything else.
            </p>
            <p className="text-white/30 text-xs mb-10">
              {confirmedEmail
                ? <>Confirmation sent to <span className="text-white/50">{confirmedEmail}</span></>
                : 'A confirmation email is on its way.'}
            </p>
            <a href="/" className="inline-block px-8 py-3 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors">
              ← Back to PluggPress
            </a>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <Helmet>
        <title>Cry808 Custom 1 — PluggPress</title>
        <meta name="description" content="A custom Cry808 article or interview, homepage feature and Instagram promotion for $5, handled securely through Stripe." />
      </Helmet>
      {/* Unlisted: never indexed. A plain <meta> (React 19 hoists it into <head>);
          react-helmet-async 2 drops <meta> tags under React 19. nginx also sends X-Robots-Tag. */}
      <meta name="robots" content="noindex, nofollow" />
      <Navbar />

      <div className="flex-1 max-w-2xl mx-auto px-6 py-10 w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Cry808 · Custom Package</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">Cry808 Custom 1</h1>
        <p className="text-white/50 text-sm mb-6">
          A custom feature on <span className="text-purple-400">Cry808</span> with Instagram promotion. Fill this out once and pay securely with Stripe.
        </p>

        <div className="px-5 py-4 mb-6 border border-amber-500/25 bg-amber-950/10 rounded-lg">
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-sm font-bold text-white">⭐ Cry808 Custom 1</span>
            <span className="text-lg font-extrabold text-amber-400">{PRICE}</span>
          </div>
          <ul className="space-y-1.5 text-xs text-white/60">
            {CUSTOM_1_SERVICES.map((s) => (
              <li key={s} className="flex items-start gap-2"><Check /><span>{s}</span></li>
            ))}
          </ul>
        </div>

        {canceled && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 mb-5 border border-amber-500/25 bg-amber-950/10 text-amber-200/70 text-xs rounded-lg">
            <span>Payment canceled — you weren't charged. Your details are still here; please re-add your cover artwork and pictures.</span>
            <button type="button" onClick={() => setCanceled(false)} className="text-amber-200/40 hover:text-amber-200/80 flex-shrink-0" aria-label="Dismiss">✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="c1-artistName">Artist Name <span className="text-red-400">*</span></label>
              <input id="c1-artistName" name="artistName" value={form.artistName} onChange={handle} placeholder="Your artist name" className={inputCls} disabled={isLoading} maxLength={255} />
              {errors.artistName && <p className="text-red-400 text-xs mt-1.5">{errors.artistName}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="c1-email">Email <span className="text-red-400">*</span></label>
              <input id="c1-email" name="email" type="email" value={form.email} onChange={handle} placeholder="your@email.com" className={inputCls} disabled={isLoading} maxLength={255} />
              {errors.email && <p className="text-red-400 text-xs mt-1.5">{errors.email}</p>}
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="c1-instagram">Instagram Handle <span className="text-red-400">*</span></label>
            <input id="c1-instagram" name="instagram" value={form.instagram} onChange={handle} placeholder="@yourhandle" className={inputCls} disabled={isLoading} maxLength={200} />
            {errors.instagram && <p className="text-red-400 text-xs mt-1.5">{errors.instagram}</p>}
          </div>

          <div id="c1-links">
            <label className={labelCls}>Music Links <span className="text-red-400">*</span> <span className="text-white/30 normal-case font-normal">(at least one)</span></label>
            {errors.links && <p className="text-red-400 text-xs mb-2">{errors.links}</p>}
            <div className="space-y-2.5">
              {[
                ['spotifyUrl', '🎵', 'Spotify', 'https://open.spotify.com/track/...'],
                ['youtubeUrl', '▶️', 'YouTube', 'https://youtube.com/watch?v=...'],
                ['appleMusicUrl', '🍎', 'Apple Music', 'https://music.apple.com/...'],
                ['soundcloudUrl', '☁️', 'SoundCloud', 'https://soundcloud.com/...'],
              ].map(([key, emoji, label, ph]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="text-base w-7 flex-shrink-0 text-center select-none">{emoji}</span>
                  <input name={key} type="url" value={form[key]} onChange={linkChange} placeholder={`${label} — ${ph}`} aria-label={label} maxLength={500}
                    className="flex-1 min-w-0 px-3 py-2.5 bg-white/[0.04] border border-white/10 text-white text-xs placeholder-white/25 focus:outline-none focus:border-amber-400/50 rounded-lg transition-colors" disabled={isLoading} />
                </div>
              ))}
            </div>
          </div>

          <div id="c1-cover">
            <label className={labelCls}>Cover Artwork <span className="text-red-400">*</span> <span className="text-white/30 normal-case font-normal">(max 5MB)</span></label>
            {cover ? (
              <div className="relative">
                <img src={cover.preview} alt="Cover artwork preview" className="w-full h-44 object-cover rounded-lg border border-white/10" />
                <button type="button" onClick={() => setCover(null)} aria-label="Remove cover artwork" disabled={isLoading}
                  className="absolute top-2 right-2 bg-black/70 hover:bg-red-900/80 text-white w-7 h-7 flex items-center justify-center text-xs rounded-md border border-white/20 transition-colors">
                  ✕
                </button>
              </div>
            ) : (
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={handleCover} disabled={isLoading} aria-label="Cover artwork" className={fileCls} />
            )}
            {errors.cover && <p className="text-red-400 text-xs mt-1.5">{errors.cover}</p>}
          </div>

          <div id="c1-pictures">
            <label className={labelCls}>Artist Pictures <span className="text-white/30 normal-case font-normal">(optional · up to {MAX_PICTURES} · max 5MB each)</span></label>
            {pictures.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
                {pictures.map((p, i) => (
                  <div key={i} className="relative">
                    <img src={p.preview} alt={`Artist picture ${i + 1}`} className="w-full aspect-square object-cover rounded-lg border border-white/10" />
                    <button type="button" onClick={() => setPictures((list) => list.filter((_, j) => j !== i))} aria-label={`Remove picture ${i + 1}`} disabled={isLoading}
                      className="absolute top-1.5 right-1.5 bg-black/70 hover:bg-red-900/80 text-white w-6 h-6 flex items-center justify-center text-[10px] rounded-md border border-white/20 transition-colors">
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
            {pictures.length < MAX_PICTURES && (
              <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={handlePictures} disabled={isLoading}
                aria-label="Artist pictures" className={fileCls} />
            )}
            <p className="text-[10px] text-white/25 mt-1.5">{pictures.length} of {MAX_PICTURES} added</p>
            {errors.pictures && <p className="text-red-400 text-xs mt-1.5">{errors.pictures}</p>}
          </div>

          <div id="c1-snippets">
            <label className={labelCls}>Music Snippet Links {optional}</label>
            <p className="text-[11px] text-white/30 -mt-1 mb-2.5">Links to short clips you'd like in your slides or Instagram post (Google Drive, Dropbox, SoundCloud…).</p>
            <div className="space-y-2.5">
              {form.snippets.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="url" value={s} onChange={(e) => setSnippet(i, e.target.value)} placeholder="https://..." aria-label={`Snippet link ${i + 1}`} maxLength={500}
                    className="flex-1 min-w-0 px-3 py-2.5 bg-white/[0.04] border border-white/10 text-white text-xs placeholder-white/25 focus:outline-none focus:border-amber-400/50 rounded-lg transition-colors" disabled={isLoading} />
                  {(form.snippets.length > 1 || s) && (
                    <button type="button" onClick={() => removeSnippet(i)} aria-label={`Remove snippet link ${i + 1}`} disabled={isLoading}
                      className="w-9 h-9 flex-shrink-0 flex items-center justify-center text-xs text-white/40 hover:text-red-300 border border-white/10 rounded-lg transition-colors">
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
            {form.snippets.length < MAX_SNIPPETS && (
              <button type="button" onClick={addSnippet} disabled={isLoading} className="mt-2.5 text-xs text-amber-400 hover:text-amber-300">+ Add another snippet link</button>
            )}
            {errors.snippets && <p className="text-red-400 text-xs mt-1.5">{errors.snippets}</p>}
          </div>

          <div>
            <label className={labelCls} htmlFor="c1-details">Additional Information or Special Requests {optional}</label>
            <textarea id="c1-details" name="details" value={form.details} onChange={handle} rows={5} maxLength={10000}
              placeholder="Anything we should know: your story, interview topics, release dates, how you'd like the Instagram post…"
              className={`${inputCls} resize-none`} disabled={isLoading} />
          </div>

          {serverError && <p className="text-red-400 text-sm" role="alert">{serverError}</p>}

          <button type="submit" disabled={isLoading}
            className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {isLoading ? 'Uploading & redirecting to secure checkout…' : `Pay ${PRICE} & Submit →`}
          </button>
          <p className="text-center text-white/25 text-[10px]">
            One secure payment via Stripe. Non-refundable regardless of outcome.
          </p>
        </form>
      </div>

      <Footer />
    </div>
  )
}
