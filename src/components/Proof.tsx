import { useState } from "react"
import { fetchScores } from "../lib/backend"
import { useLoad, useSeen } from "../lib/hooks"
import { SCALE_LIMIT } from "../lib/night"
import type { ReleasedPeak, Score } from "../lib/types"
import { Failed, Skeleton } from "./States"

const SIZE = 420
const LIMIT = 1000
const PEAK_LIMIT = 4000
const percent = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`
const at = (value: number) => (Math.min(value, LIMIT) / LIMIT) * SIZE

const Scatter = ({ score }: { score: Score }) => {
  const [method, setMethod] = useState<"ours" | "line">("ours")
  const column = method === "ours" ? 1 : 2
  return (
    <figure className="scatter">
      <div className="chips" role="group" aria-label="Compare methods">
        <button aria-pressed={method === "ours"} onClick={() => setMethod("ours")}>
          Our rebuild
        </button>
        <button aria-pressed={method === "line"} onClick={() => setMethod("line")}>
          Straight line
        </button>
      </div>
      <svg viewBox={`-6 -6 ${SIZE + 12} ${SIZE + 12}`} aria-label={`Rebuilt against real readings, ${method === "ours" ? "our rebuild" : "straight line"}`}>
        <line className="scatter-true" x1="0" y1={SIZE} x2={SIZE} y2="0" />
        {score.sample.map((point, index) => (
          <circle key={index} className="scatter-dot" r="3" style={{ transform: `translate(${at(point[0])}px, ${SIZE - at(point[column])}px)` }} />
        ))}
      </svg>
      <figcaption>
        <span>Real reading, 0 to 1,000</span>
        <span>On the line is a perfect guess. Below it is too low.</span>
      </figcaption>
    </figure>
  )
}

const Peaks = ({ peaks }: { peaks: ReleasedPeak[] }) => (
  <ol className="peaks">
    {peaks.map((peak) => (
      <li key={peak.name} title={`Our raw estimate was ${peak.estimate.toLocaleString("en-IN")}`}>
        <span>{peak.name}</span>
        <div>
          <i className="peak-released" style={{ width: percent(peak.released / PEAK_LIMIT, 1) }} />
          <i className="peak-estimate" style={{ left: percent(peak.estimate / PEAK_LIMIT, 1) }} />
          <i className="peak-limit" style={{ left: percent(SCALE_LIMIT / PEAK_LIMIT, 1) }} />
        </div>
        <b>{peak.released.toLocaleString("en-IN")}</b>
      </li>
    ))}
  </ol>
)

export const Proof = () => {
  const { target, seen } = useSeen<HTMLElement>()
  const { data, error, retry } = useLoad(fetchScores, "scores")
  return (
    <section ref={target} className={seen ? "paper proof seen" : "paper proof"}>
      <div className="wrap">
        <h2>We hid 15,000 hours to see how wrong it is.</h2>
        {error ? (
          <Failed what="The test results" retry={retry} />
        ) : !data ? (
          <Skeleton height={520} />
        ) : (
          <>
            <div className="proof-grid">
              <Scatter score={data.worst_hours} />
              <div>
                <p className="lead">
                  On the worst hours of bad days, the rebuild is typically off by {percent(data.worst_hours.error)}. A straight line across the gap is off by{" "}
                  {percent(data.worst_hours.line_error)}.
                </p>
                <p>
                  Drop those hours, as the average does today, and the day reads {percent(-data.worst_hours.day_dropped!)} too low. Rebuild them and it reads{" "}
                  {percent(-data.worst_hours.day_rebuilt!)} too low.
                </p>
                <p>
                  The range we print held the real reading {percent(data.worst_hours.band)} of the time. Above 700 that falls to{" "}
                  {percent(data.worst_hours.band_above_700)}, because few neighbours are left up there to learn from.
                </p>
                <a className="button" href="/method/">
                  Read the method
                </a>
              </div>
            </div>
            <div className="limits">
              <div>
                <h3>What it cannot tell you</h3>
                <p>
                  A day after Diwali, eight of these stations’ missing peaks were published. Blank Hours had marked all eight as off the scale. Its raw
                  estimates fell far short of the real numbers, so past 1,000 we only ever say “at least 1,000”.
                </p>
                <ul className="legend legend-peaks">
                  <li className="legend-released">Published later</li>
                  <li className="legend-raw">Our raw estimate</li>
                  <li className="legend-limit">Where the instrument stops</li>
                </ul>
              </div>
              <Peaks peaks={data.released_peaks.peaks} />
            </div>
          </>
        )}
      </div>
    </section>
  )
}
