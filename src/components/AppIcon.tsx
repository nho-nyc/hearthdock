import { useEffect, useRef, useState } from 'react'

const cache = new Map<string, Promise<string | null>>()

function load(key: string, fetcher: () => Promise<string | null>) {
  let hit = cache.get(key)
  if (!hit) {
    hit = fetcher().catch(() => null)
    cache.set(key, hit)
    // Do not remember failures; the catalog may simply not be ready yet.
    void hit.then((value) => value ?? cache.delete(key))
  }
  return hit
}

/** An icon that is only requested once it scrolls into view. */
export function AppIcon(props: {
  cacheKey: string
  fetcher: () => Promise<string | null>
  name: string
  size: number
}) {
  const { cacheKey, size } = props
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  const fetcher = useRef(props.fetcher)
  useEffect(() => {
    fetcher.current = props.fetcher
  })
  const url = loaded?.key === cacheKey ? loaded.url : null

  useEffect(() => {
    let alive = true
    const request = () =>
      load(cacheKey, () => fetcher.current()).then(
        (value) => alive && setLoaded({ key: cacheKey, url: value }),
      )
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      void request()
      return () => {
        alive = false
      }
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect()
        void request()
      }
    })
    observer.observe(element)
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [cacheKey])

  const style = { width: size, height: size, fontSize: size * 0.45 }
  return url ? (
    <img className="app-icon" src={url} alt="" style={style} draggable={false} />
  ) : (
    <span ref={ref} className="app-icon letter" style={style} aria-hidden="true">
      {props.name.charAt(0).toUpperCase()}
    </span>
  )
}
