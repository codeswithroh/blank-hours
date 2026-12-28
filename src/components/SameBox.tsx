import { useMemo, useState } from "react"
import { fetchInstruments } from "../lib/backend"
import { useLoad, useSeen } from "../lib/hooks"
import { addHours, hourLabel } from "../lib/time"
import type { Instruments, Night } from "../lib/types"
import { Failed, Skeleton } from "./States"

const STATIONS = [6358, 10486, 8365, 17, 6931, 5613]
const TRACES: { key: Exclude<keyof Instruments, "hour">; label: string; detail: string }[] = [
  { key: "pm25", label: "Dust", detail: "PM2.5" },
  { key: "no", label: "Nitric oxide", detail: "NO" },
  { key: "no2", label: "Nitrogen dioxide", detail: "NO₂" },
  { key: "so2", label: "Sulphur dioxide", detail: "SO₂" },
  { key: "co", label: "Carbon monoxide", detail: "CO" },
  { key: "o3", label: "Ozone", detail: "O₃" },
]
const COLUMN = 24
const HEIGHT = 56

const Trace = ({ hours, field, label, detail, active, onHover }: { hours: Instruments[]; field: Exclude<keyof Instruments, "hour">; label: string; detail: string; active: number | null; onHover: (hour: number | null) => void }) => {
  const top = Math.max(...hours.map((hour) => hour[field] ?? 0), 0.01)
  const value = active === null ? null : hours[active][field]
  return (
    <div className={field === "pm25" ? "trace trace-dust" : "trace"}>
      <p>
        {label} <small>{detail}</small>
      </p>
      <svg viewBox={`0 0 ${hours.length * COLUMN} ${HEIGHT}`} preserveAspectRatio="none" onPointerLeave={() => onHover(null)}>
        {hours.map((hour, index) => {
          const level = hour[field]
          return (
            <g key={hour.hour} onPointerEnter={() => onHover(index)}>
              <rect className="trace-hit" x={index * COLUMN} width={COLUMN} height={HEIGHT} />
              {level === null ? (
                <rect className="trace-blank" x={index * COLUMN + 2} y="2" width={COLUMN - 4} height={HEIGHT - 4} rx="3" />
              ) : (
                <rect className={active === index ? "trace-bar trace-on" : "trace-bar"} style={{ "--order": index } as React.CSSProperties} x={index * COLUMN + 2} y={HEIGHT - Math.max(3, (level / top) * HEIGHT)} width={COLUMN - 4} height={Math.max(3, (level / top) * HEIGHT)} rx="2" />
              )}
            </g>
          )
        })}
      </svg>
      <output>{active === null ? "" : value === null ? "blank" : value.toFixed(value < 10 ? 1 : 0)}</output>
    </div>
  )
}

export const SameBox = ({ night, running, blank }: { night: Night; running: number; blank: number }) => {
  const [station, setStation] = useState(STATIONS[0])
  const [active, setActive] = useState<number | null>(null)
  const { target, seen } = useSeen<HTMLElement>()
  const from = addHours(night.from, 6)
  const to = addHours(night.from, 23)
  const { data, error, loading, retry } = useLoad(() => fetchInstruments(station, from, to), `${station}`)
  const options = useMemo(() => STATIONS.map((id) => night.stations.find((item) => item.id === id)!), [night])
  return (
    <section ref={target} className={seen ? "paper same-box seen" : "paper same-box"}>
      <div className="wrap same-box-grid">
        <div>
          <h2>Most stations never went down.</h2>
          <p className="lead">
            Each station is one box with several sensors. On Diwali night {running} of {blank} blank hours came from boxes whose gas sensors kept
            working. Only the dust sensor went silent.
          </p>
          <p>On other nights this season that happened in about 1.5% of all station-hours. So a silent dust sensor in a working box is a clue, and we use it.</p>
          <div className="chips" role="group" aria-label="Choose a station">
            {options.map((item) => (
              <button key={item.id} aria-pressed={item.id === station} onClick={() => setStation(item.id)}>
                {item.name}
              </button>
            ))}
          </div>
        </div>
        <div className={loading ? "traces traces-loading" : "traces"}>
          {error ? (
            <Failed what="This station" retry={retry} />
          ) : data ? (
            <>
              {TRACES.map((trace) => (
                <Trace key={trace.key + station} hours={data} field={trace.key} label={trace.label} detail={trace.detail} active={active} onHover={setActive} />
              ))}
              <p className="traces-axis">
                <span>{hourLabel(from)}</span>
                <span>{active === null ? "Hover an hour" : hourLabel(data[active].hour)}</span>
                <span>{hourLabel(to)}</span>
              </p>
            </>
          ) : (
            <Skeleton height={420} />
          )}
        </div>
      </div>
    </section>
  )
}
