import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import cry808Logo from '../assets/bundle/cry808.webp'
import artistHeatLogo from '../assets/bundle/artistheat.webp'
import overallsLogo from '../assets/bundle/2koveralls.webp'

// Double Feature Bundle, $9: pick ANY TWO of Cry808 / ArtistHeat / 2K Overalls.
// One form, one $9 Stripe Checkout (bundle kind double_feature_v2, d2_ reference):
//   1. ArtistHeat picked: ServerHeat saves the pending ArtistHeat submission and
//      issues the bundle reference.
//   2. 2K Overalls picked: Server2K saves the pending 2K submission under that
//      reference (or issues one when ArtistHeat isn't picked).
//   3. Server808 uploads the artwork once, saves the pending Cry808 submission
//      (only when Cry808 is picked) and creates the ONE Checkout Session.
// Each submission is marked paid only by its own Stripe webhook. The old $10
// Cry808 + ArtistHeat routes stay on the backends for orders started before.
const CRY808_API_URL = import.meta.env.VITE_CRY808_API_URL
const ARTISTHEAT_API_URL = import.meta.env.VITE_ARTISTHEAT_API_URL
const TWOK_API_URL = (import.meta.env.VITE_2KOVERALLS_API_URL || 'https://api.2koveralls.com').replace(/\/$/, '')
const PENDING_KEY = 'pluggpress_double_feature_pending_submission'
const PATH = '/submit-double-feature'

const PUBS = [
  { id: 'cry808', name: 'Cry808', logo: cry808Logo, tile: 'bg-black', ring: 'border-purple-500 shadow-[0_0_26px_-8px_rgba(168,85,247,0.9)]', text: 'text-purple-400', check: 'bg-purple-500', blurb: 'Hip-hop & R&B culture' },
  { id: 'artistheat', name: 'ArtistHeat', logo: artistHeatLogo, tile: 'bg-white', ring: 'border-red-500 shadow-[0_0_26px_-8px_rgba(239,68,68,0.9)]', text: 'text-red-400', check: 'bg-red-500', blurb: 'Rising artist spotlights' },
  { id: '2koveralls', name: '2K Overalls', logo: overallsLogo, tile: 'bg-[#F57818]', ring: 'border-[#F57818] shadow-[0_0_26px_-8px_rgba(245,120,24,0.95)]', text: 'text-[#F57818]', check: 'bg-[#F57818]', blurb: 'Hip-hop reference & reviews' },
]
const ORDER = PUBS.map((p) => p.id)
const byId = Object.fromEntries(PUBS.map((p) => [p.id, p]))

const inputCls = 'w-full px-4 py-3 bg-white/[0.04] border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-amber-400/50 transition-colors rounded-lg'
const labelCls = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-2'

function Check({ className = 'w-4 h-4 text-amber-400' }) {
  return (
    <svg className={`${className} flex-shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
    </svg>
  )
}

// First readable message from any of the three APIs' error shapes.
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

const joinNames = (ids) => ids.map((id) => byId[id]?.name).filter(Boolean)

export default function SubmitDoubleFeature() {
  const [form, setForm] = useState({
    artistName: '', email: '', title: '', genre: '', instagramUrl: '',
    content: '', youtubeUrl: '', spotifyUrl: '', soundcloudUrl: '', appleMusicUrl: '',
    image: null,
  })
  const [picks, setPicks] = useState([]) // publication ids, canonical order
  const [imagePreview, setImagePreview] = useState(null)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('form') // form | success
  const [canceled, setCanceled] = useState(false)
  const [serverError, setServerError] = useState('')
  const [confirmed, setConfirmed] = useState({ email: '', picks: [] })
  const submitting = useRef(false) // one checkout per click, even on a double click

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    const saved = sessionStorage.getItem(PENDING_KEY)
    if (checkout === 'success') {
      try {
        const s = JSON.parse(saved || '{}')
        setConfirmed({ email: s.email || '', picks: Array.isArray(s.picks) ? s.picks : [] })
      } catch { /* ignore */ }
      sessionStorage.removeItem(PENDING_KEY)
      setStatus('success')
      window.history.replaceState({}, '', PATH)
    } else if (checkout === 'canceled') {
      if (saved) {
        try {
          const { picks: savedPicks, ...fields } = JSON.parse(saved)
          setForm((p) => ({ ...p, ...fields }))
          if (Array.isArray(savedPicks)) setPicks(ORDER.filter((id) => savedPicks.includes(id)))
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

  const toggle = (id) => {
    if (isLoading) return
    setPicks((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id)
      if (p.length >= 2) return p // exactly two: deselect one to switch
      return ORDER.filter((x) => x === id || p.includes(x))
    })
    if (errors.picks) setErrors((p) => ({ ...p, picks: undefined }))
  }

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
    if (picks.length !== 2) e.picks = 'Choose exactly two publications'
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
    if (e.picks) document.getElementById('df-picks')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return !Object.keys(e).length
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting.current || !validate()) return
    submitting.current = true
    setIsLoading(true)
    setServerError('')
    const fail = 'Failed to start checkout. Please try again.'
    try {
      const { image, ...fields } = form
      const pair = ORDER.filter((id) => picks.includes(id))
      let bundleRef = ''
      let artistheatId = ''
      let twokId = ''

      // 1. ArtistHeat (pending) + the bundle reference
      if (pair.includes('artistheat')) {
        const r = await fetch(`${ARTISTHEAT_API_URL}/api/bundles/double-feature-v2`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
        })
        if (!r.ok) throw new Error(await errorMessage(r, fail))
        const d = await r.json()
        artistheatId = d.submissionId
        bundleRef = d.bundleRef
      }

      // 2. 2K Overalls (pending), same reference (or a new one without ArtistHeat)
      if (pair.includes('2koveralls')) {
        const r = await fetch(`${TWOK_API_URL}/api/bundles/double-feature-v2`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...fields, ...(bundleRef ? { bundleRef } : {}) }),
        })
        if (!r.ok) throw new Error(await errorMessage(r, fail))
        const d = await r.json()
        twokId = d.submissionId
        bundleRef = d.bundleRef || bundleRef
      }

      // 3. Artwork once + Cry808 (pending, when picked) + the one $9 Checkout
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
      fd.append('publications', pair.join(','))
      if (artistheatId) fd.append('artistheat_submission_id', artistheatId)
      if (twokId) fd.append('twokoveralls_submission_id', twokId)

      const r3 = await fetch(`${CRY808_API_URL}/api/bundles/double-feature-v2/checkout`, { method: 'POST', body: fd })
      if (!r3.ok) throw new Error(await errorMessage(r3, fail))
      const { url } = await r3.json()
      if (!url) throw new Error(fail)

      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...fields, picks: pair }))
      window.location.href = url
      return
    } catch (err) {
      setServerError(err instanceof TypeError ? 'Network error. Please try again.' : err.message)
    }
    submitting.current = false
    setIsLoading(false)
  }

  if (status === 'success') {
    const names = joinNames(confirmed.picks)
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
        <Helmet>
          <title>Double Feature Confirmed | PluggPress</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full text-center">
            <div className="text-6xl mb-6">🎬</div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3">Payment received!</h1>
            <p className="text-white/50 text-sm leading-relaxed mb-2">
              {names.length === 2
                ? <>Your Double Feature is at the top of the review queue on both <span className={`${byId[confirmed.picks[0]].text} font-semibold`}>{names[0]}</span> and <span className={`${byId[confirmed.picks[1]].text} font-semibold`}>{names[1]}</span>. Expect to hear from us within 1–2 days.</>
                : 'Your Double Feature is at the top of the review queue on both publications. Expect to hear from us within 1–2 days.'}
            </p>
            <p className="text-white/30 text-xs mb-10">
              {confirmed.email
                ? <>Confirmation sent to <span className="text-white/50">{confirmed.email}</span></>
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

  const pickedNames = joinNames(picks)

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <Helmet>
        <title>Double Feature Bundle: Any 2 Publications for $9 | PluggPress</title>
        <meta name="description" content="Pick any two of Cry808, ArtistHeat and 2K Overalls and get a dedicated article on each with one form and one $9 payment, handled securely through Stripe." />
        {/* Unlisted product: reachable only by its direct URL, kept out of search engines. */}
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <Navbar />

      <div className="flex-1 max-w-2xl mx-auto px-6 py-10 w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">Pick any 2 · Bundle</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">Double Feature Bundle</h1>
        <p className="text-white/50 text-sm mb-6">
          Choose any two of our three publications. Fill this out once, pay once with Stripe, and you're at the top of both queues.
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 mb-6 border border-amber-500/25 bg-amber-950/10 rounded-lg">
          <div className="flex items-center gap-3 whitespace-nowrap">
            <span className="text-sm font-bold text-white">🎬 Double Feature</span>
            <span className="text-sm font-bold text-white/35 line-through decoration-2" aria-label="Was $10">$10</span>
            <span className="text-lg font-black text-amber-400" aria-label="Now $9">$9</span>
            <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-black">Save $1</span>
          </div>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/40">
            <li className="flex items-center gap-1.5"><Check />2 articles</li>
            <li className="flex items-center gap-1.5"><Check />1–2 day turnaround</li>
          </ul>
        </div>

        {canceled && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 mb-5 border border-amber-500/25 bg-amber-950/10 text-amber-200/70 text-xs rounded-lg">
            <span>Payment canceled, you weren't charged. Your details are still here; re-add your cover art if you had one.</span>
            <button type="button" onClick={() => setCanceled(false)} className="text-amber-200/40 hover:text-amber-200/80 flex-shrink-0" aria-label="Dismiss">✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <fieldset id="df-picks" disabled={isLoading}>
            <legend className={`${labelCls} flex w-full items-center justify-between`}>
              <span>Choose 2 publications <span className="text-red-400">*</span></span>
              <span className={`normal-case font-mono tracking-normal ${picks.length === 2 ? 'text-amber-400' : 'text-white/35'}`} aria-live="polite">{picks.length} of 2 selected</span>
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PUBS.map((p) => {
                const on = picks.includes(p.id)
                const locked = !on && picks.length >= 2
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-disabled={locked}
                    onClick={() => toggle(p.id)}
                    title={locked ? 'Deselect one to switch' : undefined}
                    className={`relative flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all sm:flex-col sm:items-stretch sm:p-3.5
                      ${on ? `${p.ring} bg-white/[0.06]` : 'border-white/10 bg-white/[0.02] hover:border-white/25'}
                      ${locked ? 'opacity-40 cursor-not-allowed hover:border-white/10' : 'cursor-pointer'}`}
                  >
                    <span className={`flex h-14 w-20 flex-shrink-0 items-center justify-center rounded-lg px-2 sm:h-16 sm:w-full ${p.tile}`}>
                      <img src={p.logo} alt="" className="max-h-9 w-auto max-w-full object-contain sm:max-h-10" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-extrabold ${p.text}`}>{p.name}</span>
                      <span className="block text-[11px] text-white/40">{p.blurb}</span>
                    </span>
                    <span className={`absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full border ${on ? `${p.check} border-transparent` : 'border-white/25 bg-black/40'}`} aria-hidden>
                      {on && <Check className="w-3 h-3 text-white" />}
                    </span>
                  </button>
                )
              })}
            </div>
            {errors.picks
              ? <p className="text-red-400 text-xs mt-2" role="alert">{errors.picks}</p>
              : <p className="text-white/30 text-[11px] mt-2">{picks.length === 2 ? `One article on ${pickedNames[0]} and one on ${pickedNames[1]}.` : picks.length === 1 ? 'Pick one more.' : 'Tap two cards. To switch, deselect one first.'}</p>}
          </fieldset>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="df-artist">Artist Name <span className="text-red-400">*</span></label>
              <input id="df-artist" name="artistName" value={form.artistName} onChange={handle} placeholder="Your artist name" maxLength={200} className={inputCls} disabled={isLoading} />
              {errors.artistName && <p className="text-red-400 text-xs mt-1.5">{errors.artistName}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="df-email">Email <span className="text-red-400">*</span></label>
              <input id="df-email" name="email" type="email" value={form.email} onChange={handle} placeholder="your@email.com" maxLength={254} className={inputCls} disabled={isLoading} />
              {errors.email && <p className="text-red-400 text-xs mt-1.5">{errors.email}</p>}
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="df-title">Song / Project Title <span className="text-red-400">*</span></label>
            <input id="df-title" name="title" value={form.title} onChange={handle} placeholder="Name of your song, EP, or album" maxLength={200} className={inputCls} disabled={isLoading} />
            {errors.title && <p className="text-red-400 text-xs mt-1.5">{errors.title}</p>}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls} htmlFor="df-genre">Genre <span className="text-white/30 normal-case font-normal">(optional)</span></label>
              <input id="df-genre" name="genre" value={form.genre} onChange={handle} placeholder="e.g. R&B, Afrobeats, Hip-Hop" maxLength={80} className={inputCls} disabled={isLoading} />
            </div>
            <div>
              <label className={labelCls} htmlFor="df-ig">Instagram <span className="text-white/30 normal-case font-normal">(optional)</span></label>
              <input id="df-ig" name="instagramUrl" value={form.instagramUrl} onChange={handle} placeholder="@yourhandle" maxLength={200} className={inputCls} disabled={isLoading} />
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="df-content">About Your Sound <span className="text-red-400">*</span></label>
            <textarea id="df-content" name="content" value={form.content} onChange={handle} rows={5} maxLength={5000}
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
                  <input name={key} type="url" value={form[key]} onChange={handle} placeholder={`${label}: ${ph}`} aria-label={label} maxLength={500}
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
            className="w-full px-4 py-4 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {isLoading ? 'Redirecting to secure checkout…' : picks.length === 2 ? `Pay $9 & Submit to ${pickedNames[0]} + ${pickedNames[1]} →` : 'Pay $9 & Submit to Both →'}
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
