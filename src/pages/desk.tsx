import { ArrowLeft, ArrowRight, Check, Copy, DownloadSimple } from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import { Footer, Nav } from "../components/Chrome"
import { Failed, Skeleton } from "../components/States"
import { fetchBlankNights, fetchNight } from "../lib/backend"
import { useLoad } from "../lib/hooks"
import { mount } from "../lib/mount"
import { countedAt, countVerdict, REASONS, recordedAt, stationAverage } from "../lib/night"
import { addHours, hourLabel, nightLabel, noonOf, shortDay } from "../lib/time"
import type { Night, Station, Verdict } from "../lib/types"
import "../styles/desk.css"

const SEASONS = [
  { first: "2025-10-01", last: "2025-12-30" },
  { first: "2026-10-01", last: "2026-12-26" },
]
const OPENING = "2026-11-08"
const VERDICTS = Object.keys(REASONS) as Verdict[]
const SORTS = {
  blank: { label: "Most blank hours", key: (station: Station) => -station.verdict.filter(Boolean).length },
  change: { label: "Biggest change", key: (station: Station) => stationAverage(station, recordedAt) - stationAverage(station, countedAt) },
  worst: { label: "Dirtiest air", key: (station: Station) => -stationAverage(station, countedAt) },
}
type Sort = keyof typeof SORTS
type Cell = { station: number; hour: number }

const shiftDay = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
const inSeason = (date: string) => SEASONS.some((season) => date >= season.first && date <= season.last)
const fromAddress = () => {
  const date = new URLSearchParams(window.location.search).get("night") ?? ""
  return inSeason(date) ? date : OPENING
}

const whole = (value: number) => Math.round(value).toLocaleString("en-IN")

const sentenceFor = (station: Station, night: Night) => {
  const blank = station.pm25.map((_, hour) => hour).filter((hour) => recordedAt(station, hour) === null)
  const off = countVerdict(station, "off_scale")
  const left = stationAverage(station, recordedAt)
  const counted = stationAverage(station, countedAt)
  if (!blank.length) return `${station.name} reported every hour. It averaged ${whole(left)} µg/m³ of PM2.5.`
  const span = `${hourLabel(addHours(night.from, blank[0]))} and ${hourLabel(addHours(night.from, blank[blank.length - 1] + 1))}`
  const averages = `The hours it did report average ${whole(left)} µg/m³. With the blank hours estimated from neighbouring stations, that becomes ${off ? "at least" : "about"} ${whole(counted)}.`
  return `${station.name} has no usable PM2.5 reading for ${blank.length} ${blank.length === 1 ? "hour" : "hours"} between ${span}. ${off ? `${off} of those ${off === 1 ? "was" : "were"} probably above 1,000 µg/m³, the most the instrument can record. ` : ""}${averages} (Estimate by Blank Hours from OpenAQ data, not an official figure.)`
}

const toCsv = (night: Night) => {
  const header = "station,agency,hour_ist,recorded_pm25,rebuilt_pm25,range_low,range_high,reason"
  const lines = night.stations.flatMap((station) =>
    station.pm25.map((_, hour) => {
      const verdict = station.verdict[hour]
      const time = new Date(Date.parse(night.from) + hour * 3_600_000 + 19_800_000).toISOString().slice(0, 16).replace("T", " ")
      const cells = [recordedAt(station, hour), station.estimate[hour], station.low[hour], station.high[hour]].map((value) => value ?? "")
      return [`"${station.name}"`, station.agency, time, ...cells, verdict ? REASONS[verdict].label : ""].join(",")
    }),
  )
  return [header, ...lines].join("\n")
}

const download = (night: Night, date: string) => {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([toCsv(night)], { type: "text/csv" }))
  link.download = `blank-hours-${date}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}

const NightPicker = ({ date, onPick }: { date: string; onPick: (date: string) => void }) => {
  const { data, error, retry } = useLoad(fetchBlankNights, "nights")
  const most = Math.max(...(data?.map((item) => item.off_scale) ?? [1]))
  const byDate = new Map(data?.map((item) => [item.night, item]))
  return (
    <div className="nights">
      <div className="nights-bar">
        <button className="square" title="Previous night" aria-label="Previous night" disabled={!inSeason(shiftDay(date, -1))} onClick={() => onPick(shiftDay(date, -1))}>
          <ArrowLeft weight="bold" />
        </button>
        <label>
          <span>Night of</span>
          <input type="date" value={date} min={SEASONS[0].first} max={SEASONS[1].last} onChange={(event) => inSeason(event.target.value) && onPick(event.target.value)} />
        </label>
        <button className="square" title="Next night" aria-label="Next night" disabled={!inSeason(shiftDay(date, 1))} onClick={() => onPick(shiftDay(date, 1))}>
          <ArrowRight weight="bold" />
        </button>
      </div>
      {error ? (
        <Failed what="The calendar" retry={retry} />
      ) : (
        SEASONS.map((season) => (
          <div key={season.first} className="season">
            <span>{season.first.slice(0, 4)}</span>
            <div>
              {Array.from({ length: Math.round((Date.parse(season.last) - Date.parse(season.first)) / 86_400_000) + 1 }, (_, index) => shiftDay(season.first, index)).map((day) => {
                const count = byDate.get(day)?.off_scale ?? 0
                return (
                  <button
                    key={day}
                    className={count ? "day day-off" : "day"}
                    aria-pressed={day === date}
                    aria-label={`${nightLabel(day)}, ${count} hours off the scale`}
                    title={`${shortDay(noonOf(day))}: ${count ? `${count} hours off the scale` : "nothing off the scale"}`}
                    onClick={() => onPick(day)}
                  >
                    <i style={{ height: count ? `${Math.max(14, Math.sqrt(count / most) * 100)}%` : "4px" }} />
                  </button>
                )
              })}
            </div>
          </div>
        ))
      )}
    </div>
  )
}

const Matrix = ({ night, stations, picked, onPick }: { night: Night; stations: Station[]; picked: Cell; onPick: (cell: Cell) => void }) => (
  <div className="matrix" style={{ "--hours": night.hours } as React.CSSProperties}>
    <div className="matrix-axis" aria-hidden="true">
      <span />
      {Array.from({ length: night.hours }, (_, hour) => (
        <span key={hour}>{hour % 3 === 0 ? hourLabel(addHours(night.from, hour)) : ""}</span>
      ))}
    </div>
    {stations.map((station) => (
      <div key={station.id} className={picked.station === station.id ? "matrix-row matrix-picked" : "matrix-row"}>
        <button className="matrix-name" onClick={() => onPick({ station: station.id, hour: Math.max(0, station.verdict.findIndex(Boolean)) })}>
          {station.name}
        </button>
        {station.pm25.map((_, hour) => {
          const value = recordedAt(station, hour)
          const verdict = station.verdict[hour]
          const reason = verdict ? REASONS[verdict].label : "Blank, gap too long to rebuild"
          const text = `${station.name}, ${hourLabel(addHours(night.from, hour))}: ${value === null ? reason : `${whole(value)} µg/m³`}`
          return (
            <button
              key={hour}
              className={value === null ? `cell cell-blank cell-${verdict ?? "unknown"}` : "cell"}
              aria-label={text}
              title={text}
              aria-pressed={picked.station === station.id && picked.hour === hour}
              onClick={() => onPick({ station: station.id, hour })}
            >
              {value !== null && <i style={{ "--size": Math.min(1, Math.sqrt(value / 1000)) } as React.CSSProperties} />}
            </button>
          )
        })}
      </div>
    ))}
  </div>
)

const CHART = { width: 480, height: 190, top: 1200 }

const StationPanel = ({ station, night, hour, onHour }: { station: Station; night: Night; hour: number; onHour: (hour: number) => void }) => {
  const [copied, setCopied] = useState(false)
  const verdict = station.verdict[hour]
  const value = recordedAt(station, hour)
  const sentence = sentenceFor(station, night)
  const column = CHART.width / station.pm25.length
  const y = (level: number) => CHART.height - (Math.min(level, CHART.top) / CHART.top) * CHART.height
  useEffect(() => setCopied(false), [sentence])
  const copy = async () => {
    await navigator.clipboard.writeText(sentence)
    setCopied(true)
  }
  return (
    <aside className="panel" aria-label={station.name}>
      <h2>{station.name}</h2>
      <p className="panel-sub">
        {station.city}, run by {station.agency}
      </p>
      <svg className="panel-chart" viewBox={`0 0 ${CHART.width} ${CHART.height}`} aria-label={`Hourly PM2.5 at ${station.name}`}>
        <line className="panel-limit" x1="0" x2={CHART.width} y1={y(1000)} y2={y(1000)} />
        <text className="panel-limit-text" x="4" y={y(1000) - 6}>
          1,000
        </text>
        {station.pm25.map((_, at) => {
          const recorded = recordedAt(station, at)
          const estimate = station.estimate[at]
          return (
            <g key={at} className={at === hour ? "bar bar-on" : "bar"} onClick={() => onHour(at)}>
              <rect className="hour-hit" x={at * column} width={column} height={CHART.height} />
              {recorded !== null ? (
                <rect className="bar-recorded" x={at * column + 2} width={column - 4} y={y(recorded)} height={CHART.height - y(recorded)} rx="2" />
              ) : estimate !== null ? (
                <>
                  <rect className="bar-band" x={at * column + 3} width={column - 6} y={y(station.high[at]!)} height={Math.max(3, y(station.low[at]!) - y(station.high[at]!))} rx="5" />
                  <circle className="bar-estimate" cx={(at + 0.5) * column} cy={y(estimate)} r="4" />
                </>
              ) : null}
            </g>
          )
        })}
      </svg>
      <div className="panel-hour">
        <p className="panel-time">{hourLabel(addHours(night.from, hour))}</p>
        {value !== null ? (
          <p className="panel-value">
            {whole(value)} <small>µg/m³ recorded</small>
          </p>
        ) : verdict ? (
          <>
            <p className={`panel-value value-${verdict}`}>
              {verdict === "off_scale" ? "At least 1,000" : `About ${whole(station.estimate[hour]!)}`} <small>µg/m³ rebuilt</small>
            </p>
            {verdict !== "off_scale" && (
              <p>
                Likely between {whole(station.low[hour]!)} and {whole(station.high[hour]!)}.
              </p>
            )}
            <p>
              <strong>{REASONS[verdict].label}.</strong> {REASONS[verdict].detail}
            </p>
          </>
        ) : (
          <p>Blank for more than a day, or too few neighbours were reporting. We leave it blank.</p>
        )}
      </div>
      <div className="panel-story">
        <p>{sentence}</p>
        <button className="button" onClick={copy}>
          {copied ? <Check weight="bold" /> : <Copy weight="bold" />} {copied ? "Copied" : "Copy this paragraph"}
        </button>
      </div>
    </aside>
  )
}

const Desk = () => {
  const [date, setDate] = useState(fromAddress)
  const [sort, setSort] = useState<Sort>("change")
  const [only, setOnly] = useState<Verdict | null>(null)
  const [picked, setPicked] = useState<Cell | null>(null)
  const from = noonOf(date)
  const { data, error, loading, retry } = useLoad(() => fetchNight(from, addHours(from, 23)), date)

  const pick = (next: string) => {
    setDate(next)
    setPicked(null)
    window.history.replaceState(null, "", `?night=${next}`)
  }

  const stations = useMemo(() => {
    const list = data?.stations.filter((station) => !only || station.verdict.includes(only)) ?? []
    return [...list].sort((a, b) => SORTS[sort].key(a) - SORTS[sort].key(b))
  }, [data, sort, only])

  const cell = picked ?? (stations[0] && { station: stations[0].id, hour: Math.max(0, stations[0].verdict.findIndex(Boolean)) })
  const station = stations.find((item) => item.id === cell?.station) ?? stations[0]
  const totals = useMemo(() => new Map(VERDICTS.map((verdict) => [verdict, data?.stations.reduce((sum, item) => sum + countVerdict(item, verdict), 0) ?? 0])), [data])

  return (
    <>
      <Nav page="desk" />
      <main className="desk wrap">
        <div className="desk-head">
          <h1>Which hours went missing?</h1>
          <p>Pick a night. Bigger dots mean dirtier air. Coloured rings are blank hours, and the colour is the likely reason.</p>
        </div>
        <NightPicker date={date} onPick={pick} />
        <div className="desk-tools">
          <div className="chips" role="group" aria-label="Show one reason only">
            {VERDICTS.map((verdict) => (
              <button key={verdict} className={`reason reason-${verdict}`} aria-pressed={only === verdict} title={REASONS[verdict].detail} onClick={() => setOnly(only === verdict ? null : verdict)}>
                <i /> {REASONS[verdict].label} <b>{totals.get(verdict)}</b>
              </button>
            ))}
          </div>
          <label className="sort">
            Sort by
            <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
              {Object.entries(SORTS).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="button" disabled={!data || loading} title="Every station and hour for this night" onClick={() => data && download(data, date)}>
            <DownloadSimple weight="bold" /> Download CSV
          </button>
        </div>
        {error ? (
          <Failed what="This night" retry={retry} />
        ) : !data ? (
          <Skeleton height={640} />
        ) : (
          <div className={loading ? "desk-body desk-loading" : "desk-body"}>
            {stations.length ? (
              <Matrix night={data} stations={stations} picked={cell} onPick={setPicked} />
            ) : (
              <p className="nothing">No blank hours of that kind on this night.</p>
            )}
            {station && cell && <StationPanel station={station} night={data} hour={cell.hour} onHour={(hour) => setPicked({ station: station.id, hour })} />}
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}

mount(<Desk />)
