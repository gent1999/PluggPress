import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import cry808Logo from '../assets/bundle/cry808.webp'
import artistHeatLogo from '../assets/bundle/artistheat.webp'
import overallsLogo from '../assets/bundle/2koveralls.webp'

// 3 in 1 Press Bundle promo (homepage only).
// - Opens by itself ~3 s after landing, ONCE per browser session (sessionStorage).
// - X / Esc / backdrop: the card shrinks toward the right edge into a small floating tab.
// - The tab expands back into the card. After the first showing, later homepage visits
//   in the same session get the tab only, never the automatic popup again.
const KEY = 'pluggpress_triple_bundle_promo_v1' // '' (never shown) | 'tab'
const DELAY_MS = 3000
const ANIM_MS = 460
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const PUBS = [
  { name: 'Cry808', logo: cry808Logo, tile: 'bg-black border-purple-500/70 shadow-[0_0_18px_-6px_rgba(168,85,247,0.8)]', text: 'text-purple-400' },
  { name: 'ArtistHeat', logo: artistHeatLogo, tile: 'bg-white border-red-500/80 shadow-[0_0_18px_-6px_rgba(239,68,68,0.8)]', text: 'text-red-400' },
  { name: '2K Overalls', logo: overallsLogo, tile: 'bg-[#F57818] border-[#F57818] shadow-[0_0_18px_-6px_rgba(245,120,24,0.9)]', text: 'text-[#F57818]' },
]

export default function BundlePopup() {
  // view: hidden (before the timer) | open | closing | tab | opening
  const [view, setView] = useState(() => {
    try { return sessionStorage.getItem(KEY) === 'tab' ? 'tab' : 'hidden' } catch { return 'hidden' }
  })
  const [intro, setIntro] = useState(false) // fade-in only for the automatic opening (the FLIP animation handles re-opening)
  const card = useRef(null)
  const tab = useRef(null)
  const cta = useRef(null)

  // first visit in this session: open after ~3 s
  useEffect(() => {
    if (view !== 'hidden') return undefined
    const t = setTimeout(() => {
      try { sessionStorage.setItem(KEY, 'tab') } catch { /* private mode: still once per page load */ }
      setIntro(true)
      setView('open')
    }, DELAY_MS)
    return () => clearTimeout(t)
  }, [view])

  // transform that puts the card exactly over the tab (FLIP)
  const towardTab = useCallback(() => {
    const c = card.current?.getBoundingClientRect()
    const t = tab.current?.getBoundingClientRect()
    if (!c || !t || !c.width) return 'translate(40vw, 0) scale(0.1)'
    const sx = t.width / c.width
    const sy = t.height / c.height
    const dx = t.left + t.width / 2 - (c.left + c.width / 2)
    const dy = t.top + t.height / 2 - (c.top + c.height / 2)
    return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`
  }, [])

  const close = useCallback(() => {
    if (view !== 'open') return
    if (reduceMotion()) { setView('tab'); return }
    setView('closing')
  }, [view])
  const expand = () => {
    if (view !== 'tab') return
    setIntro(false)
    if (reduceMotion()) { setView('open'); return }
    setView('opening')
  }

  // closing: animate the card into the tab, then show the tab
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return undefined
    if (view === 'closing') {
      el.style.transition = `transform ${ANIM_MS}ms cubic-bezier(.6,.05,.4,1), opacity ${ANIM_MS}ms ease, border-radius ${ANIM_MS}ms ease`
      el.style.transform = towardTab()
      el.style.opacity = '0'
      el.style.borderRadius = '999px'
      const t = setTimeout(() => setView('tab'), ANIM_MS)
      return () => clearTimeout(t)
    }
    if (view === 'opening') {
      // start on top of the tab, then grow back to full size
      el.style.transition = 'none'
      el.style.transform = towardTab()
      el.style.opacity = '0'
      el.style.borderRadius = '999px'
      void el.offsetWidth // commit the start state
      el.style.transition = `transform ${ANIM_MS}ms cubic-bezier(.2,.9,.3,1), opacity ${ANIM_MS * 0.6}ms ease, border-radius ${ANIM_MS}ms ease`
      el.style.transform = 'none'
      el.style.opacity = '1'
      el.style.borderRadius = ''
      const t = setTimeout(() => setView('open'), ANIM_MS)
      return () => clearTimeout(t)
    }
    if (view === 'open') {
      el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; el.style.borderRadius = ''
    }
    return undefined
  }, [view, towardTab])

  // Esc closes; focus the button when the card opens
  useEffect(() => {
    if (view !== 'open') return undefined
    cta.current?.focus({ preventScroll: true })
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, close])

  const cardVisible = view === 'open' || view === 'closing' || view === 'opening'
  const tabVisible = view === 'tab' || view === 'closing' || view === 'opening'

  return (
    <>
      {/* floating tab: right edge (desktop), bottom-right corner (mobile) */}
      <button
        ref={tab}
        type="button"
        onClick={expand}
        aria-label="Open the 3 in 1 Press Bundle offer: $13"
        aria-hidden={view !== 'tab'}
        tabIndex={view === 'tab' ? 0 : -1}
        className={`fixed z-[60] flex items-center gap-2 border border-amber-400 bg-[#0b0b10] px-3.5 py-2 text-xs font-extrabold tracking-wide text-white shadow-[0_0_24px_-6px_rgba(168,85,247,0.75)] transition-[opacity,transform] duration-300 hover:bg-[#15121f]
          bottom-4 right-3 rounded-full sm:bottom-auto sm:right-0 sm:top-1/2 sm:-translate-y-1/2 sm:rounded-l-xl sm:rounded-r-none sm:border-r-0 sm:px-4 sm:py-3 sm:text-[13px]
          ${view === 'tab' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 animate-pulse" aria-hidden />
        <span>3 in 1 Bundle <span className="text-white/40">|</span> <span className="text-amber-400">$13</span></span>
      </button>

      {cardVisible && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="presentation">
          <div
            onClick={close}
            className={`absolute inset-0 bg-black/70 backdrop-blur-[2px] transition-opacity duration-300 ${view === 'open' || view === 'opening' ? 'opacity-100' : 'opacity-0'}`}
            aria-hidden
          />
          <div
            ref={card}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bundle-promo-title"
            className={`relative w-full max-w-[460px] origin-center overflow-hidden rounded-2xl border-2 border-amber-400 bg-[#07070a] px-5 pb-6 pt-7 text-center text-white shadow-[0_0_60px_-12px_rgba(147,51,234,0.7)] will-change-transform sm:px-8 sm:pb-8 sm:pt-9 ${intro && view === 'open' ? 'animate-[ppPromoIn_.38s_cubic-bezier(.2,.9,.3,1)]' : ''}`}
          >
            {/* subtle purple glow */}
            <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[120%] -translate-x-1/2 rounded-full bg-purple-600/25 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-28 -right-16 h-48 w-48 rounded-full bg-purple-700/20 blur-3xl" aria-hidden />

            <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white">
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M5 5l10 10M15 5L5 15" /></svg>
            </button>

            <div className="relative">
              <span className="inline-block -rotate-2 rounded-md bg-amber-400 px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-black shadow-[0_6px_18px_-6px_rgba(251,191,36,0.8)] sm:text-sm">Save $2</span>
              <h2 id="bundle-promo-title" className="mt-3 text-[34px] font-black uppercase leading-[0.95] tracking-tight sm:text-[44px]">
                3 in 1<br /><span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">Press Bundle</span>
              </h2>
              <p className="mt-2.5 text-sm text-white/60 sm:text-[15px]">One submission. Three published articles.</p>

              <ul className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
                {PUBS.map((p) => (
                  <li key={p.name} className="flex flex-col items-center gap-1.5">
                    <span className={`flex h-14 w-full items-center justify-center rounded-lg border px-2 sm:h-16 ${p.tile}`}>
                      <img src={p.logo} alt={p.name} className="max-h-9 w-auto max-w-full object-contain sm:max-h-10" />
                    </span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${p.text}`}>{p.name}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex items-end justify-center gap-3">
                <span className="text-xl font-bold text-white/35 line-through decoration-2 sm:text-2xl" aria-label="Was $15">$15</span>
                <span className="text-5xl font-black leading-none text-white sm:text-6xl" aria-label="Now $13">$13</span>
              </div>
              <p className="mt-1 text-[11px] text-white/35">3 articles · one Stripe payment · 1–2 day turnaround</p>

              <Link
                ref={cta}
                to="/submit-triple-press"
                className="mt-5 block w-full rounded-lg bg-amber-400 px-4 py-3.5 text-base font-extrabold text-black transition-colors hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Get All 3 Features
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
