import { useState, useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

// Double Feature Bundle: one form, one $10 Stripe Checkout, one article on
// Cry808 + one on ArtistHeat.
//   1. ArtistHeat API (ServerHeat) saves the pending ArtistHeat submission and
//      returns its id + a bundle reference.
//   2. Cry808 API (Server808) uploads the artwork once, saves the pending Cry808
//      submission and creates the single Checkout Session.
// Both submissions are marked paid only by the Stripe webhooks.
const CRY808_API_URL = import.meta.env.VITE_CRY808_API_URL
const ARTISTHEAT_API_URL = import.meta.env.VITE_ARTISTHEAT_API_URL
const PENDING_KEY = 'pluggpress_double_feature_pending_submission'
const PATH = '/submit-double-feature'

const inputCls = 'w-full px-4 py-3 bg-white/[0.04] border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-amber-400/50 transition-colors rounded-lg'
const labelCls = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-2'

function Check() {
  return (
    <svg className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  )
}

// First readable message from either API's error shape.
async function errorMessage(r, fallback) {
  try {
    const d = await r.json()
    if (r.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
    if (Array.isArray(d.errors) && d.errors[0]?.msg) return d.errors[0].msg
    const fieldErrors = d.details?.fieldErrors && Object.values(d.details.fieldErrors).flat()
    if (fieldErrors?.length) return fieldErrors[0]
    return d.message || d.error || fallback
  } catch {
    return fallback
  }
}

export default function SubmitDoubleFeature() {
  const [form, setForm] = useState({
    artistName: '', email: '', title: '', genre: '', instagramUrl: '',
    content: '', youtubeUrl: '', spotifyUrl: '', soundcloudUrl: '', appleMusicUrl: '',
    image: null,
  })
  const [imagePreview, setImagePreview] = useState(null)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('form') // form | success
  const [canceled, setCanceled] = useState(false)
  const [serverError, setServerError] = useState('')
  const [confirmedEmail, setConfirmedEmail] = useState('')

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
        try { setForm((p) => ({ ...p, ...JSON.parse(saved) })) } catch { /* ignore */ }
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

  const handleImage = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') { setErrors((p) => ({ ...p, image: 'Images only (JPG, PNG, WebP…)' })); return }
    if (file.size > 5 * 1024 * 1024) { setErrors((p) => ({ ...p, image: 'Image must be under 5MB' })); return }
    setErrors((p) => ({ ...p, image: undefined }))
    set('image', file)
    const reader = new FileReader()
    reader.onloadend = () => setImagePreview(reader.result)
    reader.readAsDataURL(file)
  }

  const validate = () => {
    const e = {}
    const isUrl = (v) => /^https?:\/\/\S+$/i.test(v.trim())
    if (!form.artistName.trim()) e.artistName = 'Required'
    if (!form.email.trim()) e.email = 'Required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email'
    if (!form.title.trim()) e.title = 'Required'
    if (!form.content.trim()) e.content = 'Required'
    else if (form.content.trim().length < 50) e.content = 'At least 50 characters'
    const links = ['youtubeUrl', 'spotifyUrl', 'soundcloudUrl', 'appleMusicUrl'].filter((k) => form[k].trim())
    if (!links.length) e.links = 'At least one streaming link required'
    else if (links.some((k) => !isUrl(form[k]))) e.links = 'Links must start with https://'
    setErrors(e)
    return !Object.keys(e).length
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setIsLoading(true)
    setServerError('')
    try {
      const { image, ...fields } = form

      // 1. ArtistHeat submission (pending) + bundle reference
      const r1 = await fetch(`${ARTISTHEAT_API_URL}/api/bundles/double-feature`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      })
      if (!r1.ok) throw new Error(await errorMessage(r1, 'Failed to start checkout. Please try again.'))
      const { submissionId, bundleRef } = await r1.json()

      // 2. Cry808 submission (pending) + artwork upload + the one $10 Checkout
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
      fd.append('bundle_ref', bundleRef)
      fd.append('artistheat_submission_id', submissionId)

      const r2 = await fetch(`${CRY808_API_URL}/api/bundles/double-feature/checkout`, { method: 'POST', body: fd })
      if (!r2.ok) throw new Error(await errorMessage(r2, 'Failed to start checkout. Please try again.'))
      const { url } = await r2.json()
      if (!url) throw new Error('Failed to start checkout. Please try again.')

      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...fields }))
      window.location.href = url
      return
    } catch (err) {
      setServerError(err instanceof TypeError ? 'Network error. Please try again.' : err.message)
    }
    setIsLoading(false)
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
        <Helmet>
          <title>Double Feature Confirmed — PluggPress</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full text-center">
            <div className="text-6xl mb-6">🎬</div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3">Payment received!</h1>
            <p className="text-white/50 text-sm leading-relaxed mb-2">
              Your Double Feature is at the top of the review queue on both <span className="text-purple-400 font-semibold">Cry808</span> and <span className="text-red-400 font-semibold">ArtistHeat</span>. Expect to hear from us within 1–2 days.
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
        <title>Double Feature Bundle: Cry808 + ArtistHeat — PluggPress</title>
        <meta name="description" content="Get a dedicated article on Cry808 and on ArtistHeat with one form and one $10 payment, handled securely through Stripe." />
        {/* Unlisted product: reachable only by its direct URL, kept out of search engines. */}
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <Navbar />

      <div className="flex-1 max-w-2xl mx-auto px-6 py-10 w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Cry808 + ArtistHeat · Bundle</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">Double Feature Bundle</h1>
        <p className="text-white/50 text-sm mb-6">
          One article on Cry808 and one on ArtistHeat. Fill this out once, pay once with Stripe, and you're at the top of both queues.
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 mb-6 border border-amber-500/25 bg-amber-950/10 rounded-lg">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-white">🎬 Double Feature</span>
            <span className="text-sm font-bold text-amber-400">$10</span>
          </div>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/40">
            <li className="flex items-center gap-1.5"><Check /><span className="text-purple-400">Cry808</span> article</li>
            <li className="flex items-center gap-1.5"><Check /><span className="text-red-400">ArtistHeat</span> article</li>
            <li className="flex items-center gap-1.5"><Check />1–2 day turnaround</li>
          </ul>
        </div>

        {canceled && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 mb-5 border border-amber-500/25 bg-amber-950/10 text-amber-200/70 text-xs rounded-lg">
            <span>Payment canceled — you weren't charged. Your details are still here; re-add your cover art if you had one.</span>
            <button type="button" onClick={() => setCanceled(false)} className="text-amber-200/40 hover:text-amber-200/80 flex-shrink-0" aria-label="Dismiss">✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="df-artist">Artist Name <span className="text-red-400">*</span></label>
              <input id="df-artist" name="artistName" value={form.artistName} onChange={handle} placeholder="Your artist name" className={inputCls} disabled={isLoading} />
              {errors.artistName && <p className="text-red-400 text-xs mt-1.5">{errors.artistName}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="df-email">Email <span className="text-red-400">*</span></label>
              <input id="df-email" name="email" type="email" value={form.email} onChange={handle} placeholder="your@email.com" className={inputCls} disabled={isLoading} />
              {errors.email && <p className="text-red-400 text-xs mt-1.5">{errors.email}</p>}
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="df-title">Song / Project Title <span className="text-red-400">*</span></label>
            <input id="df-title" name="title" value={form.title} onChange={handle} placeholder="Name of your song, EP, or album" className={inputCls} disabled={isLoading} />
            {errors.title && <p className="text-red-400 text-xs mt-1.5">{errors.title}</p>}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="df-genre">Genre <span className="text-white/30 normal-case font-normal">(optional)</span></label>
              <input id="df-genre" name="genre" value={form.genre} onChange={handle} placeholder="e.g. R&B, Afrobeats, Hip-Hop" className={inputCls} disabled={isLoading} />
            </div>
            <div>
              <label className={labelCls} htmlFor="df-ig">Instagram <span className="text-white/30 normal-case font-normal">(optional)</span></label>
              <input id="df-ig" name="instagramUrl" value={form.instagramUrl} onChange={handle} placeholder="@yourhandle" className={inputCls} disabled={isLoading} />
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="df-content">About Your Sound <span className="text-red-400">*</span></label>
            <textarea id="df-content" name="content" value={form.content} onChange={handle} rows={5}
              placeholder="Tell us about your music, your style, your story. We use this for both articles. (min 50 chars)"
              className={`${inputCls} resize-none`} disabled={isLoading} />
            <div className="flex justify-between items-center mt-1.5">
              {errors.content ? <p className="text-red-400 text-xs">{errors.content}</p> : <span className="text-[10px] text-white/25">min 50 chars</span>}
              <span className={`text-[10px] font-mono ${form.content.trim().length >= 50 ? 'text-amber-400' : 'text-white/25'}`}>{form.content.length}</span>
            </div>
          </div>

          <div>
            <label className={labelCls}>Streaming Links <span className="text-red-400">*</span> <span className="text-white/30 normal-case font-normal">(at least one)</span></label>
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
                  <input name={key} type="url" value={form[key]} onChange={handle} placeholder={`${label} — ${ph}`} aria-label={label}
                    className="flex-1 min-w-0 px-3 py-2.5 bg-white/[0.04] border border-white/10 text-white text-xs placeholder-white/25 focus:outline-none focus:border-amber-400/50 rounded-lg transition-colors" disabled={isLoading} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>Cover Art <span className="text-white/30 normal-case font-normal">(optional · max 5MB · used for both articles)</span></label>
            {imagePreview ? (
              <div className="relative">
                <img src={imagePreview} alt="Preview" className="w-full h-44 object-cover rounded-lg border border-white/10" />
                <button type="button" onClick={() => { set('image', null); setImagePreview(null) }} aria-label="Remove image"
                  className="absolute top-2 right-2 bg-black/70 hover:bg-red-900/80 text-white w-7 h-7 flex items-center justify-center text-xs rounded-md border border-white/20 transition-colors">
                  ✕
                </button>
              </div>
            ) : (
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={handleImage} disabled={isLoading} aria-label="Cover art"
                className={`${inputCls} file:mr-3 file:py-1 file:px-3 file:border-0 file:rounded file:bg-white/[0.08] file:text-white/60 file:text-xs file:cursor-pointer`} />
            )}
            {errors.image && <p className="text-red-400 text-xs mt-1.5">{errors.image}</p>}
          </div>

          {serverError && <p className="text-red-400 text-sm" role="alert">{serverError}</p>}

          <button type="submit" disabled={isLoading}
            className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {isLoading ? 'Redirecting to secure checkout…' : 'Pay $10 & Submit to Both →'}
          </button>
          <p className="text-center text-white/25 text-[10px]">
            One secure payment via Stripe covers both articles. Non-refundable regardless of outcome.
          </p>
        </form>
      </div>

      <Footer />
    </div>
  )
}
