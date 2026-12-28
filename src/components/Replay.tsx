import { ArrowDown, Eraser, Pause, Play } from "@phosphor-icons/react"
import type Lenis from "lenis"
import { useEffect, useMemo, useRef, useState } from "react"
import { useScrollProgress } from "../lib/hooks"
import { averagesOf, blankAt, countedAt, isBlank, recordedAt } from "../lib/night"
import { MAP_RATIO, pathOf, project, type Frame } from "../lib/projection"
import type { SmokeState } from "../lib/smoke"
import { addHours, hourLabel } from "../lib/time"
import type { Night } from "../lib/types"
import outline from "../outline.json"
import { Smoke } from "./Smoke"

const FIRST_HOUR = 6
const LAST_HOUR = 21
const APPROACH = 0.2
const PLAY_SECONDS = 16
const CHART = { width: 520, height: 150 }
const CHART_TOP = 760

const ease = (value: number) => value * value * (3 - 2 * value)
const between = (value: number, low: number, high: number) => Math.min(1, Math.max(0, (value - low) / (high - low)))

const mapFrame = (width: number, height: number): Frame => {
  const wide = width > 900
  const space = wide ? { left: width * 0.42, top: 84, width: width * 0.56, height: height - 120 } : { left: 8, top: 150, width: width - 16, height: height * 0.46 }
  const mapWidth = Math.min(space.width, space.height * MAP_RATIO)
  const mapHeight = mapWidth / MAP_RATIO
  return { left: space.left + (space.width - mapWidth) / 2, top: space.top + (space.height - mapHeight) / 2, width: mapWidth, height: mapHeight }
}

const chartPoint = (value: number, index: number) => ({
  x: (index / (LAST_HOUR - FIRST_HOUR)) * CHART.width,
  y: CHART.height - (value / CHART_TOP) * CHART.height,
})

const chartPath = (values: number[]) =>
  values.map((value, index) => chartPoint(value, index)).map(({ x, y }, index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")

const levelAt = (values: number[], position: number) => {
  const low = Math.floor(position)
  const high = Math.min(values.length - 1, low + 1)
  return values[low] + (values[high] - values[low]) * (position - low)
}

export const Replay = ({ night, scroller }: { night: Night; scroller: React.RefObject<Lenis | null> }) => {
  const section = useRef<HTMLElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const clip = useRef<SVGRectElement>(null)
  const cursor = useRef<SVGLineElement>(null)
  const smoke = useRef<SmokeState>({ sources: [], map: 0, reach: 60, time: 0, fade: 1 })
  const [hour, setHour] = useState(FIRST_HOUR)
  const [playing, setPlaying] = useState(false)
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  const frame = useMemo(() => mapFrame(viewport.width, viewport.height), [viewport])
  const left = useMemo(() => averagesOf(night, recordedAt), [night])
  const counted = useMemo(() => averagesOf(night, countedAt), [night])
  const levels = useMemo(() => night.stations.map((station) => station.pm25.map((_, at) => (countedAt(station, at) ?? 0) / 1000)), [night])
  const blanks = useMemo(() => night.stations.map((station) => station.pm25.map((_, at) => Number(isBlank(station, at)))), [night])
  const places = useMemo(() => night.stations.map((station) => project(station.lon, station.lat, frame)), [night, frame])

  useEffect(() => {
    const measure = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [])

  const place = (progress: number) => {
    const map = ease(between(progress, 0.04, APPROACH))
    const position = FIRST_HOUR + between(progress, APPROACH, 0.97) * (LAST_HOUR - FIRST_HOUR)
    smoke.current = {
      ...smoke.current,
      map,
      reach: frame.width / 11,
      fade: progress >= 1 && section.current!.getBoundingClientRect().bottom < 0 ? 0 : 1,
      sources: places.map((point, index) => ({ ...point, level: levelAt(levels[index], position), blank: levelAt(blanks[index], position) })),
    }
    hero.current?.style.setProperty("--gone", String(between(progress, 0.02, 0.11)))
    scene.current?.style.setProperty("--shown", String(between(progress, 0.12, APPROACH)))
    const x = ((position - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)) * CHART.width
    clip.current?.setAttribute("width", String(x))
    cursor.current?.setAttribute("transform", `translate(${x} 0)`)
    setHour(Math.round(position))
  }

  useScrollProgress(section, place)
  useEffect(() => {
    window.dispatchEvent(new Event("scroll"))
  }, [places])

  const play = () => {
    const box = section.current!.getBoundingClientRect()
    const top = window.scrollY + box.top
    const travel = box.height - window.innerHeight
    if (playing) {
      scroller.current?.scrollTo(window.scrollY, { immediate: true, force: true })
      setPlaying(false)
      return
    }
    setPlaying(true)
    if (hour >= LAST_HOUR) scroller.current?.scrollTo(top + travel * APPROACH, { immediate: true, force: true })
    scroller.current?.scrollTo(top + travel * 0.99, { duration: PLAY_SECONDS, easing: (value) => value, onComplete: () => setPlaying(false) })
  }

  const blank = blankAt(night, hour)
  const cut = hour - FIRST_HOUR
  const gap = Math.round(counted[hour] - left[hour])
  const windowOf = (values: number[]) => values.slice(FIRST_HOUR, LAST_HOUR + 1)

  return (
    <section ref={section} className="replay" aria-label="Diwali night replay">
      <div className="replay-stage">
        <Smoke state={smoke} />
        <div ref={hero} className="hero">
          <h1>
            Delhi’s worst hours
            <br />
            are <span className="worn">blank.</span>
          </h1>
          <p>
            The city’s dust monitors stop at 1,000. On Diwali night the air went past that, and {blankAt(night, 12)} of {night.stations.length} stations
            showed nothing at midnight. Blank Hours finds the missing hours and rebuilds them.
          </p>
          <div className="actions">
            <a className="button button-solid" href="#hide">
              <Eraser weight="bold" /> Hide some hours yourself
            </a>
            <button className="button" onClick={play}>
              <Play weight="fill" /> Play the night
            </button>
          </div>
          <span className="hero-cue" aria-hidden="true">
            <ArrowDown /> 8 November 2026, noon onward
          </span>
        </div>
        <div ref={scene} className="scene">
          <svg className="map" width={viewport.width} height={viewport.height} aria-label={`${blank} of ${night.stations.length} stations blank at ${hourLabel(addHours(night.from, hour))}`}>
            <path className="map-delhi" d={`${pathOf(outline.delhi, frame)}Z`} />
            {outline.yamuna.map((line, index) => (
              <path key={index} className="map-river" d={pathOf(line, frame)} />
            ))}
            {night.stations.map((station, index) => {
              const value = station.pm25[hour]
              return (
                <g key={station.id} className={value === null ? "pin pin-blank" : "pin"} transform={`translate(${places[index].x} ${places[index].y})`}>
                  <circle className="pin-reach" r="14" />
                  <circle className="pin-dot" r="4" />
                  <title>{`${station.name}: ${value === null ? "blank" : `${Math.round(value)} µg/m³`}`}</title>
                </g>
              )
            })}
          </svg>
          <div className="readout">
            <p className="readout-clock">{hourLabel(addHours(night.from, hour))}</p>
            <p className="readout-blank">
              <strong>{blank}</strong> of {night.stations.length} stations blank
            </p>
            <div className="split">
              <svg viewBox={`-2 -10 ${CHART.width + 4} ${CHART.height + 14}`} aria-label="Average with and without the blank hours">
                <defs>
                  <clipPath id="so-far">
                    <rect ref={clip} x="0" y="-10" height={CHART.height + 20} width="0" />
                  </clipPath>
                </defs>
                <line className="split-base" x1="0" x2={CHART.width} y1={CHART.height} y2={CHART.height} />
                <g clipPath="url(#so-far)">
                  <path
                    className="split-gap"
                    d={`${chartPath(windowOf(counted))}${windowOf(left)
                      .map((value, index) => chartPoint(value, index))
                      .reverse()
                      .map(({ x, y }) => `L${x.toFixed(1)} ${y.toFixed(1)}`)
                      .join("")}Z`}
                  />
                  <path className="split-left" d={chartPath(windowOf(left))} />
                  <path className="split-counted" d={chartPath(windowOf(counted))} />
                </g>
                <g ref={cursor}>
                  <line className="split-cursor" x1="0" x2="0" y1="-10" y2={CHART.height} />
                </g>
              </svg>
              <dl>
                <div className="key-left">
                  <dt>Average of what was left</dt>
                  <dd>{Math.round(windowOf(left)[cut])}</dd>
                </div>
                <div className="key-counted">
                  <dt>With the blank hours counted</dt>
                  <dd>
                    {gap > 20 && <small>at least</small>} {Math.round(windowOf(counted)[cut])}
                  </dd>
                </div>
              </dl>
            </div>
            <button className="button" onClick={play}>
              {playing ? <Pause weight="fill" /> : <Play weight="fill" />} {playing ? "Pause" : hour >= LAST_HOUR ? "Play again" : "Play the night"}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
