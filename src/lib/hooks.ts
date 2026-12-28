import { useCallback, useEffect, useRef, useState, type RefObject } from "react"

type Loaded<Result> = { data?: Result; error?: Error; loading: boolean; retry: () => void }

export const useLoad = <Result>(load: () => Promise<Result>, key: string): Loaded<Result> => {
  const [state, setState] = useState<{ data?: Result; error?: Error; key?: string }>({})
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(load)
  latest.current = load
  const request = `${key}#${attempt}`
  useEffect(() => {
    let current = true
    latest.current().then(
      (data) => current && setState({ data, key: request }),
      (error: Error) => current && setState({ error, key: request }),
    )
    return () => {
      current = false
    }
  }, [request])
  const retry = useCallback(() => setAttempt((count) => count + 1), [])
  return { data: state.data, error: state.key === request ? state.error : undefined, loading: state.key !== request, retry }
}

export const useScrollProgress = (target: RefObject<HTMLElement | null>, onProgress: (progress: number) => void) => {
  const latest = useRef(onProgress)
  latest.current = onProgress
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const box = target.current?.getBoundingClientRect()
      if (!box) return
      const travel = Math.max(1, box.height - window.innerHeight)
      latest.current(Math.min(1, Math.max(0, -box.top / travel)))
    }
    const request = () => {
      frame ||= requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", request, { passive: true })
    window.addEventListener("resize", request)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", request)
      window.removeEventListener("resize", request)
    }
  }, [target])
}

export const useSeen = <Element extends HTMLElement>(margin = "-20%") => {
  const target = useRef<Element>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!target.current) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { rootMargin: `0px 0px ${margin} 0px` })
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [margin])
  return { target, seen }
}

export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
