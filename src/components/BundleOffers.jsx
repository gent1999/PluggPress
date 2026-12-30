import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BUNDLE_OFFERS, PUBLICATIONS } from './bundleOffers.js'

// Floating bundle offers (homepage). Offers come from bundleOffers.js.
// - Desktop: a vertical list of tabs on the right edge ("Double Feature | $9", "3 in 1 Bundle | $13").
// - Mobile: one "Bundles" button (bottom-right) that expands into the same list, so nothing covers content.
// - A tab opens its offer's popup, growing out of the tab; X / Esc / backdrop shrinks it back into it.
// - The offer marked autoOpen opens by itself ~3 s after landing, ONCE per browser session
//   (sessionStorage); the list appears with it and stays for later homepage visits in the session.
const KEY = 'pluggpress_triple_bundle_promo_v1' // '' (never shown) | 'tab' (already shown this session)
const DELAY_MS = 3000
const ANIM_MS = 460
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const AUTO = BUNDLE_OFFERS.find((o) => o.autoOpen) || null
const byId = Object.fromEntries(BUNDLE_OFFERS.map((o) => [o.id, o]))

function Tab({ offer, onClick, refFn, interactive, className = '' }) {
  return (
    <button
      ref={refFn}
      type="button"
      onClick={onClick}
      aria-label={`Open the ${offer.tab} offer: ${offer.price}`}
      tabIndex={interactive ? 0 : -1}
      className={`flex items-center gap-2 whitespace-nowrap border border-amber-400 bg-[#0b0b10] text-white shadow-[0_0_24px_-6px_rgba(168,85,247,0.75)] transition-colors hover:bg-[#15121f] ${className}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full bg-amber-400 ${offer.autoOpen ? 'animate-pulse' : ''}`} aria-hidden />
      <span>{offer.tab} <span className="text-white/40">|</span> <span className="text-amber-400">{offer.price}</span></span>
    </button>
  )
}

export default function BundleOffers() {
  // phase: hidden (before the automatic opening) | idle (list showing) | open | closing | opening
  const [phase, setPhase] = useState(() => {
    if (!AUTO) return 'idle'
    try { return sessionStorage.getItem(KEY) === 'tab' ? 'idle' : 'hidden' } catch { return 'hidden' }
  })
  const [active, setActive] = useState(AUTO?.id || BUNDLE_OFFERS[0]?.id)
  const [intro, setIntro] = useState(false) // fade-in only for the automatic opening (FLIP handles the rest)
  const [menuOpen, setMenuOpen] = useState(false)
  const card = useRef(null)
  const cta = useRef(null)
  const tabs = useRef({})
  const mobileBtn = useRef(null)
  const mobileWrap = useRef(null)

  // first visit in this session: the autoOpen offer opens after ~3 s
  useEffect(() => {
    if (phase !== 'hidden' || !AUTO) return undefined
    const t = setTimeout(() => {
      try { sessionStorage.setItem(KEY, 'tab') } catch { /* private mode: still once per page load */ }
      setActive(AUTO.id)
      setIntro(true)
      setPhase('open')
    }, DELAY_MS)
    return () => clearTimeout(t)
  }, [phase])

  // where the card shrinks to / grows from: the offer's own tab (desktop) or the Bundles button (mobile)
  const anchor = useCallback(() => {
    const t = tabs.current[active]
    const r = t?.getBoundingClientRect()
    if (r && r.width) return r
    return mobileBtn.current?.getBoundingClientRect() || null
  }, [active])

  const towardAnchor = useCallback(() => {
    const c = card.current?.getBoundingClientRect()
    const t = anchor()
    if (!c || !t || !c.width || !t.width) return 'translate(40vw, 0) scale(0.1)'
    const sx = t.width / c.width
    const sy = t.height / c.height
    const dx = t.left + t.width / 2 - (c.left + c.width / 2)
    const dy = t.top + t.height / 2 - (c.top + c.height / 2)
    return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`
  }, [anchor])

  const close = useCallback(() => {
    if (phase !== 'open') return
    if (reduceMotion()) { setPhase('idle'); return }
    setPhase('closing')
  }, [phase])

  const openOffer = (id) => {
    if (phase !== 'idle') return
    setMenuOpen(false)
    setActive(id)
    setIntro(false)
    if (reduceMotion()) { setPhase('open'); return }
    setPhase('opening')
  }

  // closing: animate the card into its tab; opening: start on the tab and grow back
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return undefined
    if (phase === 'closing') {
      el.style.transition = `transform ${ANIM_MS}ms cubic-bezier(.6,.05,.4,1), opacity ${ANIM_MS}ms ease, border-radius ${ANIM_MS}ms ease`
      el.style.transform = towardAnchor()
      el.style.opacity = '0'
      el.style.borderRadius = '999px'
      const t = setTimeout(() => setPhase('idle'), ANIM_MS)
      return () => clearTimeout(t)
    }
    if (phase === 'opening') {
      el.style.transition = 'none'
      el.style.transform = towardAnchor()
      el.style.opacity = '0'
      el.style.borderRadius = '999px'
      void el.offsetWidth // commit the start state
      el.style.transition = `transform ${ANIM_MS}ms cubic-bezier(.2,.9,.3,1), opacity ${ANIM_MS * 0.6}ms ease, border-radius ${ANIM_MS}ms ease`
      el.style.transform = 'none'
      el.style.opacity = '1'
      el.style.borderRadius = ''
      const t = setTimeout(() => setPhase('open'), ANIM_MS)
      return () => clearTimeout(t)
    }
    if (phase === 'open') {
      el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; el.style.borderRadius = ''
    }
    return undefined
  }, [phase, towardAnchor])

  // Esc closes; focus the purchase button when the card opens
  useEffect(() => {
    if (phase !== 'open') return undefined
    cta.current?.focus({ preventScroll: true })
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, close])

  // mobile menu: Esc or a tap elsewhere collapses it
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    const onDown = (e) => { if (!mobileWrap.current?.contains(e.target)) setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [menuOpen])

  if (!BUNDLE_OFFERS.length) return null
  const offer = byId[active] || BUNDLE_OFFERS[0]
  const cardVisible = phase === 'open' || phase === 'closing' || phase === 'opening'
  const listMounted = phase !== 'hidden'
  const idle = phase === 'idle'

  return (
    <>
      {listMounted && (
        <>
          {/* desktop: vertical list on the right edge */}
          <nav
            aria-label="Bundle offers"
            aria-hidden={!idle}
            className={`fixed right-0 top-1/2 z-[60] hidden -translate-y-1/2 flex-col items-end gap-2 transition-opacity duration-300 sm:flex ${idle ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          >
            {BUNDLE_OFFERS.map((o) => (
              <Tab key={o.id} offer={o} interactive={idle} onClick={() => openOffer(o.id)}
                refFn={(el) => { tabs.current[o.id] = el }}
                className="rounded-l-xl rounded-r-none border-r-0 px-4 py-3 text-[13px] font-extrabold tracking-wide" />
            ))}
          </nav>

          {/* mobile: one expandable Bundles button */}
          <div ref={mobileWrap} className={`fixed bottom-4 right-3 z-[60] flex flex-col items-end gap-2 transition-opacity duration-300 sm:hidden ${idle ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
            {menuOpen && (
              <div id="bundle-offers-menu" className="flex flex-col items-end gap-2 animate-[ppPromoIn_.2s_ease-out]">
                {BUNDLE_OFFERS.map((o) => (
                  <Tab key={o.id} offer={o} interactive={idle} onClick={() => openOffer(o.id)}
                    className="rounded-full px-3.5 py-2 text-xs font-extrabold tracking-wide" />
                ))}
              </div>
            )}
            <button
              ref={mobileBtn}
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="bundle-offers-menu"
              aria-hidden={!idle}
              tabIndex={idle ? 0 : -1}
              className="flex items-center gap-2 rounded-full border border-amber-400 bg-[#0b0b10] px-3.5 py-2 text-xs font-extrabold tracking-wide text-white shadow-[0_0_24px_-6px_rgba(168,85,247,0.75)]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 animate-pulse" aria-hidden />
              Bundles
              <span className="rounded-full bg-amber-400 px-1.5 text-[10px] leading-4 text-black">{BUNDLE_OFFERS.length}</span>
              <svg viewBox="0 0 20 20" className={`h-3 w-3 transition-transform ${menuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l5-5 5 5" /></svg>
            </button>
          </div>
        </>
      )}

      {cardVisible && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="presentation">
          <div
            onClick={close}
            className={`absolute inset-0 bg-black/70 backdrop-blur-[2px] transition-opacity duration-300 ${phase === 'open' || phase === 'opening' ? 'opacity-100' : 'opacity-0'}`}
            aria-hidden
          />
          <div
            ref={card}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bundle-promo-title"
            className={`relative w-full max-w-[460px] origin-center overflow-hidden rounded-2xl border-2 border-amber-400 bg-[#07070a] px-5 pb-6 pt-7 text-center text-white shadow-[0_0_60px_-12px_rgba(147,51,234,0.7)] will-change-transform sm:px-8 sm:pb-8 sm:pt-9 ${intro && phase === 'open' ? 'animate-[ppPromoIn_.38s_cubic-bezier(.2,.9,.3,1)]' : ''}`}
          >
            <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[120%] -translate-x-1/2 rounded-full bg-purple-600/25 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-28 -right-16 h-48 w-48 rounded-full bg-purple-700/20 blur-3xl" aria-hidden />

            <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white">
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M5 5l10 10M15 5L5 15" /></svg>
            </button>

            <div className="relative">
              <span className="inline-block -rotate-2 rounded-md bg-amber-400 px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-black shadow-[0_6px_18px_-6px_rgba(251,191,36,0.8)] sm:text-sm">{offer.save}</span>
              <h2 id="bundle-promo-title" className="mt-3 text-[34px] font-black uppercase leading-[0.95] tracking-tight sm:text-[44px]">
                {offer.titleTop}<br /><span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">{offer.titleBottom}</span>
              </h2>
              <p className="mt-2.5 text-sm text-white/60 sm:text-[15px]">{offer.subtitle}</p>

              {offer.pubsCaption && <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400/80">{offer.pubsCaption}</p>}
              <ul className={`${offer.pubsCaption ? 'mt-2' : 'mt-5'} grid grid-cols-3 gap-2 sm:gap-3`}>
                {offer.pubs.map((id) => {
                  const p = PUBLICATIONS[id]
                  return (
                    <li key={id} className="flex flex-col items-center gap-1.5">
                      <span className={`flex h-14 w-full items-center justify-center rounded-lg border px-2 sm:h-16 ${p.tile}`}>
                        <img src={p.logo} alt={p.name} className="max-h-9 w-auto max-w-full object-contain sm:max-h-10" />
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${p.text}`}>{p.name}</span>
                    </li>
                  )
                })}
              </ul>

              <div className="mt-5 flex items-end justify-center gap-3">
                <span className="text-xl font-bold text-white/35 line-through decoration-2 sm:text-2xl" aria-label={`Was ${offer.was}`}>{offer.was}</span>
                <span className="text-5xl font-black leading-none text-white sm:text-6xl" aria-label={`Now ${offer.price}`}>{offer.price}</span>
              </div>
              <p className="mt-1 text-[11px] text-white/35">{offer.note}</p>

              <Link
                ref={cta}
                to={offer.href}
                className="mt-5 block w-full rounded-lg bg-amber-400 px-4 py-3.5 text-base font-extrabold text-black transition-colors hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                {offer.cta}
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
