import { useEffect, useRef, type RefObject } from "react"
import { prefersStillness } from "../lib/hooks"
import { createSmoke, type SmokeState } from "../lib/smoke"

const startSmoke = (canvas: HTMLCanvasElement) => {
  try {
    return createSmoke(canvas)
  } catch (error) {
    console.warn("The smoke needs WebGL 2, so the page shows the map without it.", error)
    return null
  }
}

export const Smoke = ({ state }: { state: RefObject<SmokeState> }) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const smoke = canvas.current && startSmoke(canvas.current)
    if (!smoke) return
    const still = prefersStillness()
    let frame = 0
    const loop = (now: number) => {
      if (state.current.fade > 0) smoke.draw({ ...state.current, time: still ? 12 : 12 + now / 1000 })
      frame = requestAnimationFrame(loop)
    }
    smoke.resize()
    frame = requestAnimationFrame(loop)
    window.addEventListener("resize", smoke.resize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", smoke.resize)
    }
  }, [state])
  return <canvas ref={canvas} className="smoke" aria-hidden="true" />
}
