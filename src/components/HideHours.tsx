import { ArrowCounterClockwise, Eye, Shuffle } from "@phosphor-icons/react"
import { useEffect, useMemo, useRef, useState } from "react"
import { rebuildHidden } from "../lib/backend"
import { useSeen } from "../lib/hooks"
import { recordedAt } from "../lib/night"
import { addHours, hourLabel } from "../lib/time"
import type { Night, Rebuilt } from "../lib/types"
import { Failed } from "./States"

const COLUMN = 34
const HEIGHT = 300
const HEADROOM = 1.12
const LONGEST = 12
const OPENING = { station: 8235, first: 10, last: 14 }

type Range = { first: number; last: number }
type Attempt = { rebuilt: Rebuilt[]; milliseconds: number }

const inside = (hour: number, range: Range | null) => !!range && hour >= range.first && hour <= range.last
const percent = (value: number) => `${Math.round(value * 100)}%`
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

export const HideHours = ({ night }: { night: Night }) => {
  const complete = useMemo(() => night.stations.filter((station) => station.pm25.every((_, hour) => recordedAt(station, hour) !== null)), [night])
  const [stationId, setStationId] = useState(OPENING.station)
  const [range, setRange] = useState<Range | null>(null)
  const [dragStart, setDragStart] = useState<number | null>(null)
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState(false)
  const [focus, setFocus] = useState(OPENING.first)
  const request = useRef(0)
  const chart = useRef<SVGSVGElement>(null)
  const { target, seen } = useSeen<HTMLElement>("-35%")
  const station = complete.find((item) => item.id === stationId) ?? complete[0]
  const values = station.pm25 as number[]
  const last = values.length - 1
  const highest = Math.max(...values, ...(attempt?.rebuilt.map((row) => row.high) ?? []), 100)
  const top = Math.min(highest, Math.max(...values) * 1.9) * HEADROOM
  const y = (value: number) => HEIGHT - Math.min(1, value / top) * HEIGHT

  const run = async (next: Range, id = station.id) => {
    const ticket = ++request.current
    setRange(next)
    setAttempt(null)
    setRevealed(false)
    setError(false)
    const hidden = Array.from({ length: next.last - next.first + 1 }, (_, index) => addHours(night.from, next.first + index))
    const started = performance.now()
    try {
      const rebuilt = await rebuildHidden(id, hidden)
      if (ticket === request.current) setAttempt({ rebuilt, milliseconds: Math.round(performance.now() - started) })
    } catch {
      if (ticket === request.current) setError(true)
    }
  }

  useEffect(() => {
    if (seen && !range) void run(OPENING)
  }, [seen])

  const span = (from: number, to: number): Range => {
    const start = Math.max(1, Math.min(from, to))
    const end = Math.min(last - 1, Math.max(from, to))
    return to >= from ? { first: start, last: Math.min(end, start + LONGEST - 1) } : { first: Math.max(start, end - LONGEST + 1), last: end }
  }

  const hourFrom = (event: React.PointerEvent) => {
    const box = chart.current!.getBoundingClientRect()
    return Math.max(0, Math.min(last, Math.floor(((event.clientX - box.left) / box.width) * values.length)))
  }

  const finish = () => {
    if (dragStart === null || !range) return
    setDragStart(null)
    void run(range)
  }

  const choose = (id: number) => {
    const next = complete.find((item) => item.id === id)!
    const readings = next.pm25 as number[]
    const length = 5
    const starts = Array.from({ length: readings.length - length - 1 }, (_, index) => index + 1)
    const worst = starts.reduce((best, start) => (average(readings.slice(start, start + length)) > average(readings.slice(best, best + length)) ? start : best), 1)
    setStationId(id)
    setFocus(worst)
    void run({ first: worst, last: worst + length - 1 }, id)
  }

  const onKey = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = Math.min(last - 1, Math.max(1, focus + step))
    setFocus(next)
    void run(event.shiftKey && range ? span(range.first, next) : { first: next, last: next })
  }

  const byHour = new Map(attempt?.rebuilt.map((row) => [Math.round((Date.parse(row.hour) - Date.parse(night.from)) / 3_600_000), row]))
  const misses = [...byHour].map(([hour, row]) => ({ ours: Math.abs(row.estimate - values[hour]) / values[hour], line: Math.abs(row.line - values[hour]) / values[hour] }))
  const ours = misses.length ? average(misses.map((miss) => miss.ours)) : 0
  const line = misses.length ? average(misses.map((miss) => miss.line)) : 0
  const pathThrough = (key: "estimate" | "line") => [...byHour].map(([hour, row], index) => `${index ? "L" : "M"}${(hour + 0.5) * COLUMN} ${y(row[key])}`).join("")

  return (
    <section ref={target} id="hide" className="hide">
      <div className="wrap">
        <div className="hide-head">
          <h2>Now you break it.</h2>
          <p className="lead">
            These stations stayed on all night, so the right answers are known. Drag across any hours to hide them. The database rebuilds them from the
            neighbours, without looking.
          </p>
        </div>
        <div className="hide-controls">
          <label>
            Station
            <select value={station.id} onChange={(event) => choose(Number(event.target.value))}>
              {complete.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button"
            title="Pick another station and hide its worst five hours"
            onClick={() => {
              const others = complete.filter((item) => item.id !== station.id)
              choose(others[Math.floor(Math.random() * others.length)].id)
            }}
          >
            <Shuffle weight="bold" /> Surprise me
          </button>
          {range && (
            <button
              className="button"
              title="Bring every hour back"
              onClick={() => {
                request.current++
                setRange(null)
                setAttempt(null)
              }}
            >
              <ArrowCounterClockwise weight="bold" /> Clear
            </button>
          )}
        </div>
        <div className="hide-chart">
          <svg
            ref={chart}
            viewBox={`0 -8 ${values.length * COLUMN} ${HEIGHT + 12}`}
            preserveAspectRatio="none"
            tabIndex={0}
            role="application"
            aria-label={`Hourly dust at ${station.name}. Drag to hide hours, or use the arrow keys and Shift.`}
            onKeyDown={onKey}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId)
              const hour = hourFrom(event)
              request.current++
              setAttempt(null)
              setRevealed(false)
              setError(false)
              setDragStart(hour)
              setFocus(hour)
              setRange(span(hour, hour))
            }}
            onPointerMove={(event) => dragStart !== null && setRange(span(dragStart, hourFrom(event)))}
            onPointerUp={finish}
            onPointerCancel={finish}
          >
            {values.map((value, hour) => {
              const hidden = inside(hour, range)
              const guess = byHour.get(hour)
              const x = hour * COLUMN
              return (
                <g key={hour} className={hidden ? "hour hour-hidden" : "hour"}>
                  <rect className="hour-hit" x={x} y="-8" width={COLUMN} height={HEIGHT + 12} />
                  {hidden && <rect className="hour-hole" x={x + 2} y="-6" width={COLUMN - 4} height={HEIGHT + 6} rx="4" />}
                  <rect className={hidden ? (revealed ? "hour-bar hour-truth" : "hour-bar hour-gone") : "hour-bar"} x={x + 4} y={y(value)} width={COLUMN - 8} height={HEIGHT - y(value)} rx="3" />
                  {guess && <rect className="hour-band" x={x + 9} y={y(guess.high)} width={COLUMN - 18} height={Math.max(4, y(guess.low) - y(guess.high))} rx="8" />}
                </g>
              )
            })}
            {attempt && <path className="hour-line" d={pathThrough("line")} />}
            {attempt && <path className="hour-estimate" d={pathThrough("estimate")} pathLength={1} />}
            {[...byHour].map(([hour, row]) => (
              <ellipse key={hour} className="hour-dot" cx={(hour + 0.5) * COLUMN} cy={y(row.estimate)} rx="5" ry="5" />
            ))}
          </svg>
          <div className="hide-axis" aria-hidden="true">
            {values.map((_, hour) => (
              <span key={hour}>{hour % 3 === 0 ? hourLabel(addHours(night.from, hour)) : ""}</span>
            ))}
          </div>
        </div>
        <div className="hide-result" aria-live="polite">
          {error ? (
            <Failed what="The rebuild" retry={() => range && void run(range)} />
          ) : !range ? (
            <p>Drag across the bars to hide some hours.</p>
          ) : dragStart !== null ? (
            <p>Let go to rebuild {range.last - range.first + 1} {range.last === range.first ? "hour" : "hours"}.</p>
          ) : !attempt ? (
            <p className="working">Asking the neighbours</p>
          ) : !attempt.rebuilt.length ? (
            <p>Too few neighbours were reporting to rebuild these hours, so we leave them blank.</p>
          ) : revealed ? (
            <dl className="misses">
              <div className="miss-ours">
                <dt>Our rebuild missed by</dt>
                <dd>{percent(ours)}</dd>
                <i style={{ width: `${Math.min(100, ours * 160)}%` }} />
              </div>
              <div className="miss-line">
                <dt>A straight line missed by</dt>
                <dd>{percent(line)}</dd>
                <i style={{ width: `${Math.min(100, line * 160)}%` }} />
              </div>
              {ours > line && <p>The straight line won this one. It wins about two times in five on ordinary hours, and one in four on the worst ones.</p>}
            </dl>
          ) : (
            <>
              <p>
                Rebuilt {attempt.rebuilt.length} {attempt.rebuilt.length === 1 ? "hour" : "hours"} from {Math.min(...attempt.rebuilt.map((row) => row.neighbours))} neighbours in{" "}
                {(attempt.milliseconds / 1000).toFixed(2)} seconds.
              </p>
              <button className="button button-solid" onClick={() => setRevealed(true)}>
                <Eye weight="bold" /> Show the real readings
              </button>
            </>
          )}
        </div>
        <ul className="legend">
          <li className="legend-estimate">Our rebuild</li>
          <li className="legend-band">Where the real reading should fall, 9 times in 10</li>
          <li className="legend-line">Straight line across the gap</li>
        </ul>
      </div>
    </section>
  )
}
