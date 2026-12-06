import { useCallback, useEffect, useState } from 'react'

// Tracks an element's rendered width (ResizeObserver). Charts use it to draw at
// their real size, so on wide screens they get more room instead of just
// scaling their text and lines up. Returns a callback ref, so it also works for
// elements that only appear later (e.g. after data loads).
export default function useElementWidth(fallback = 640) {
  const [el, setEl] = useState(null)
  const [width, setWidth] = useState(fallback)
  const ref = useCallback((node) => setEl(node), [])
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      if (w > 0) setWidth(w)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [ref, width]
}
