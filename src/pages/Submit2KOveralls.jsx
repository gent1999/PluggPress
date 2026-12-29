import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

// 2K Overalls Skip the Line ($5 article) sold on PluggPress.com. Same form as the Cry808 /
// ArtistHeat pages; the order goes to the 2K Overalls backend (Server2K), which runs the
// existing 2K Stripe Checkout (same price and branding as 2koveralls.com/submit-music), the
// verified webhook, the emails and the 2K admin queue. Stripe brings the buyer back here.
const API = (import.meta.env.VITE_2KOVERALLS_API_URL || 'https://api.2koveralls.com').replace(/\/$/, '')
const PENDING_KEY = 'pluggpress_2koveralls_pending_submission'
const PAGE = '/submit-2koveralls'
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const ACCENT = '#F57818'

const inputCls = 'w-full px-4 py-3 bg-white/[0.04] border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-amber-400/50 transition-colors rounded-lg'
const labelCls = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-2'

// Server2K field name -> form field
const SERVER_FIELDS = {
  artist_name: 'artistName', email: 'email', title: 'title', instagram_handle: 'instagramUrl', about: 'content',
  spotify_url: 'links', youtube_url: 'links', apple_music_url: 'links', soundcloud_url: 'links', links: 'links', cover_url: 'image',
}

function Check() {
  return (
    <svg className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  )
}

export default function Submit2KOveralls() {
  const [form, setForm] = useState({
    artistName: '', email: '', title: '', genre: '', instagramUrl: '',
    content: '', youtubeUrl: '', spotifyUrl: '', soundcloudUrl: '', appleMusicUrl: '',
    image: null, coverUrl: '', website: '',
  })
  const [imagePreview, setImagePreview] = useState(null)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('form') // form | success
  const [paymentState, setPaymentState] = useState('checking') // checking | paid | processing
  const [paidEmail, setPaidEmail] = useState('')
  const [canceled, setCanceled] = useState(false)
  const [serverError, setServerError] = useState('')
  const submitting = useRef(false) // one checkout per click, even on a double click

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    const sessionId = params.get('session_id')
    if (checkout === 'success') {
      try { setPaidEmail(JSON.parse(sessionStorage.getItem(PENDING_KEY) || '{}').email || '') } catch { /* ignore */ }
      sessionStorage.removeItem(PENDING_KEY)
      setStatus('success')
      window.history.replaceState({}, '', PAGE)
      // the verified Stripe webhook marks the order paid; usually within a few seconds
      let tries = 0
      let stop = false
      const poll = async () => {
        tries += 1
        try {
          const r = await fetch(`${API}/api/submissions/checkout-status?session_id=${encodeURIComponent(sessionId || '')}`)
          const d = r.ok ? await r.json() : null
          if (d?.payment_status === 'paid') { if (!stop) setPaymentState('paid'); return }
        } catch { /* retry */ }
        if (stop) return
        if (tries < 15) setTimeout(poll, 2000)
        else setPaymentState('processing')
      }
      if (sessionId) poll(); else setPaymentState('processing')
      return () => { stop = true }
    }
    if (checkout === 'canceled') {
      const saved = sessionStorage.getItem(PENDING_KEY)
      if (saved) {
        try {
          const d = JSON.parse(saved)
          setForm((p) => ({ ...p, ...d, image: null }))
          if (d.coverUrl) setImagePreview(d.coverUrl)
        } catch { /* ignore */ }
      }
      setCanceled(true)
      window.history.replaceState({}, '', PAGE)
    }
    return undefined
  }, [])

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }))
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }))
  }
  const handle = (e) => {
    set(e.target.name, e.target.value)
    if (e.target.name.endsWith('Url') && e.target.name !== 'instagramUrl' && errors.links) setErrors((p) => ({ ...p, links: undefined }))
  }

  const handleImage = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!COVER_TYPES.includes(file.type)) { setErrors((p) => ({ ...p, image: 'JPG, PNG or WebP images only' })); return }
    if (file.size > 5 * 1024 * 1024) { setErrors((p) => ({ ...p, image: 'Image must be under 5MB' })); return }
    setErrors((p) => ({ ...p, image: undefined }))
    setForm((p) => ({ ...p, image: file, coverUrl: '' }))
    const reader = new FileReader()
    reader.onloadend = () => setImagePreview(reader.result)
    reader.readAsDataURL(file)
  }

  const validate = () => {
    const e = {}
    if (!form.artistName.trim()) e.artistName = 'Required'
    if (!form.email.trim()) e.email = 'Required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email'
    if (!form.title.trim()) e.title = 'Required'
    if (!form.content.trim()) e.content = 'Required'
    else if (form.content.trim().length < 50) e.content = 'At least 50 characters'
    if (!form.youtubeUrl && !form.spotifyUrl && !form.soundcloudUrl && !form.appleMusicUrl)
      e.links = 'At least one streaming link required'
    setErrors(e)
    return !Object.keys(e).length
  }

  // Artwork goes straight to 2K Overalls' media storage with a one-time upload policy.
  const uploadImageIfPresent = async () => {
    if (form.coverUrl) return form.coverUrl
    if (!form.image) return ''
    const p = await fetch(`${API}/api/submissions/cover-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: form.image.type, size: form.image.size }),
    })
    const policy = await p.json().catch(() => ({}))
    if (!p.ok) throw new Error(policy.message || 'Image upload failed')
    const fd = new FormData()
    Object.entries(policy.fields).forEach(([k, v]) => fd.append(k, v))
    fd.append('file', form.image)
    const up = await fetch(policy.url, { method: 'POST', body: fd })
    if (!up.ok) throw new Error('Image upload failed')
    setForm((f) => ({ ...f, coverUrl: policy.publicUrl }))
    return policy.publicUrl
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting.current || !validate()) return
    submitting.current = true
    setIsLoading(true)
    setServerError('')
    try {
      let coverUrl = ''
      try { coverUrl = await uploadImageIfPresent() } catch (err) {
        setErrors((p) => ({ ...p, image: `${err.message}. Remove the image or try again.` }))
        setIsLoading(false); submitting.current = false
        return
      }
      const r = await fetch(`${API}/api/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          package: 'skip_line',
          artist_name: form.artistName, email: form.email, title: form.title, subgenre: form.genre,
          instagram_handle: form.instagramUrl, about: form.content,
          spotify_url: form.spotifyUrl, youtube_url: form.youtubeUrl, apple_music_url: form.appleMusicUrl, soundcloud_url: form.soundcloudUrl,
          cover_url: coverUrl, website: form.website,
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (r.ok && d.url) {
        const { image, ...draft } = form
        sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...draft, coverUrl }))
        window.location.href = d.url
        return
      }
      if (d.errors) {
        const mapped = {}
        Object.entries(d.errors).forEach(([k, msg]) => { mapped[SERVER_FIELDS[k] || k] = msg })
        setErrors(mapped)
      }
      setServerError(d.message || 'Failed to start checkout. Please try again.')
    } catch {
      setServerError('Network error. Please try again.')
    }
    setIsLoading(false)
    submitting.current = false
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
        <Helmet>
          <title>Submission Received — PluggPress</title>
        </Helmet>
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full text-center">
            <div className="text-6xl mb-6">⚡</div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3">
              {paymentState === 'checking' ? 'Confirming your payment…' : 'Payment received!'}
            </h1>
            <p className="text-white/50 text-sm leading-relaxed mb-2">
              {paymentState === 'processing'
                ? "Stripe is still finishing up. Your submission is saved and you'll get a confirmation email as soon as the payment clears."
                : "Your submission jumped to the top of 2K Overalls' review queue. Expect to hear from us within 1–2 days."}
            </p>
            {paidEmail && (
              <p className="text-white/30 text-xs mb-10">
                Confirmation sent to <span className="text-white/50">{paidEmail}</span>
              </p>
            )}
            <a href="/" className={`inline-block px-8 py-3 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors ${paidEmail ? '' : 'mt-8'}`}>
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
        <title>Submit to 2K Overalls — PluggPress</title>
        <meta name="description" content="Submit your music to 2K Overalls for a dedicated article. $5 skip-the-line review, handled securely through Stripe." />
      </Helmet>
      <Navbar />

      <div className="flex-1 max-w-2xl mx-auto px-6 py-10 w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">2K Overalls · Paid Submission</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">Get featured on 2K Overalls</h1>
        <p className="text-white/50 text-sm mb-6">
          Fill this out once, pay securely with Stripe, and you're at the top of the queue — all without leaving PluggPress.
        </p>

        <div className="flex items-center justify-between px-5 py-3.5 mb-6 border border-[#F57818]/30 bg-[#F57818]/[0.06] rounded-lg">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-white">⚡ Skip the Line</span>
            <span className="text-sm font-bold" style={{ color: ACCENT }}>$5</span>
          </div>
          <ul className="hidden sm:flex items-center gap-4 text-xs text-white/40">
            <li className="flex items-center gap-1.5"><Check />1–2 day turnaround</li>
          </ul>
        </div>

        {canceled && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 mb-5 border border-amber-500/25 bg-amber-950/10 text-amber-200/70 text-xs rounded-lg">
            <span>Payment canceled — your info wasn't charged. Pick up where you left off whenever you're ready.</span>
            <button onClick={() => setCanceled(false)} className="text-amber-200/40 hover:text-amber-200/80 flex-shrink-0">✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* honeypot: hidden from people, filled by bots */}
          <input name="website" value={form.website} onChange={handle} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Artist Name <span className="text-red-400">*</span></label>
              <input name="artistName" value={form.artistName} onChange={handle} placeholder="Your artist name" className={inputCls} disabled={isLoading} />
              {errors.artistName && <p className="text-red-400 text-xs mt-1.5">{errors.artistName}</p>}
            </div>
            <div>
              <label className={labelCls}>Email <span className="text-red-400">*</span></label>
              <input name="email" type="email" value={form.email} onChange={handle} placeholder="your@email.com" className={inputCls} disabled={isLoading} />
              {errors.email && <p className="text-red-400 text-xs mt-1.5">{errors.email}</p>}
            </div>
          </div>

          <div>
            <label className={labelCls}>Song / Project Title <span className="text-red-400">*</span></label>
            <input name="title" value={form.title} onChange={handle} placeholder="Name of your song, EP, or album" className={inputCls} disabled={isLoading} />
            {errors.title && <p className="text-red-400 text-xs mt-1.5">{errors.title}</p>}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Genre <span className="text-white/30 normal-case font-normal">(optional)</span></label>
              <input name="genre" value={form.genre} onChange={handle} placeholder="e.g. Trap, Drill, Boom Bap" className={inputCls} disabled={isLoading} />
            </div>
            <div>
              <label className={labelCls}>Instagram <span className="text-white/30 normal-case font-normal">(optional)</span></label>
              <input name="instagramUrl" value={form.instagramUrl} onChange={handle} placeholder="@yourhandle" className={inputCls} disabled={isLoading} />
              {errors.instagramUrl && <p className="text-red-400 text-xs mt-1.5">{errors.instagramUrl}</p>}
            </div>
          </div>

          <div>
            <label className={labelCls}>About Your Sound <span className="text-red-400">*</span></label>
            <textarea name="content" value={form.content} onChange={handle} rows={4}
              placeholder="Tell us about your music, your style, your story. (min 50 chars)"
              className={`${inputCls} resize-none`} disabled={isLoading} />
            <div className="flex justify-between items-center mt-1.5">
              {errors.content ? <p className="text-red-400 text-xs">{errors.content}</p> : <span className="text-[10px] text-white/25">min 50 chars</span>}
              <span className={`text-[10px] font-mono ${form.content.length >= 50 ? 'text-amber-400' : 'text-white/25'}`}>{form.content.length}</span>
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
                  <input name={key} type="url" value={form[key]} onChange={handle} placeholder={`${label} — ${ph}`}
                    className="flex-1 px-3 py-2.5 bg-white/[0.04] border border-white/10 text-white text-xs placeholder-white/25 focus:outline-none focus:border-amber-400/50 rounded-lg transition-colors" disabled={isLoading} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>Cover Art <span className="text-white/30 normal-case font-normal">(optional · max 5MB)</span></label>
            {imagePreview ? (
              <div className="relative">
                <img src={imagePreview} alt="Preview" className="w-full h-44 object-cover rounded-lg border border-white/10" />
                <button type="button" onClick={() => { setForm((p) => ({ ...p, image: null, coverUrl: '' })); setImagePreview(null) }}
                  className="absolute top-2 right-2 bg-black/70 hover:bg-red-900/80 text-white w-7 h-7 flex items-center justify-center text-xs rounded-md border border-white/20 transition-colors">
                  ✕
                </button>
              </div>
            ) : (
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImage} disabled={isLoading}
                className={`${inputCls} file:mr-3 file:py-1 file:px-3 file:border-0 file:rounded file:bg-white/[0.08] file:text-white/60 file:text-xs file:cursor-pointer`} />
            )}
            {errors.image && <p className="text-red-400 text-xs mt-1.5">{errors.image}</p>}
          </div>

          {serverError && <p className="text-red-400 text-sm">{serverError}</p>}

          <button type="submit" disabled={isLoading}
            className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {isLoading ? 'Redirecting to secure checkout…' : 'Pay $5 & Submit →'}
          </button>
          <p className="text-center text-white/25 text-[10px]">
            Secure payment via Stripe. Non-refundable regardless of outcome.
          </p>
        </form>
      </div>

      <Footer />
    </div>
  )
}
