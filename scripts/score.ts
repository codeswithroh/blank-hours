import { inParallel, pool, rows } from "./database.ts"

type Reading = { hour: number; pm25: number | null; stuck: boolean }
type Rebuilt = { hour: Date; line: number; estimate: number; low: number; high: number }
type Case = { station: number; from: number; to: number; day?: number[]; series: number[] }
type Guess = { truth: number; line: number; estimate: number; inside: boolean }
type Outcome = { guesses: Guess[]; test: Case; high: number }

const HOUR = 3_600_000
const CASES = 1200
const LONGEST = 12
const BUSY_DAY = 400
const SCALE_LIMIT = 1000

let seed = 20261108
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}
const pick = (limit: number) => Math.floor(random() * limit)
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const round = (value: number, digits = 3) => Number(value.toFixed(digits))

const readings = await rows<{ station_id: number; hour: Date; pm25: number | null; stuck: boolean }>(
  `select station_id, hour, pm25, stuck from readings
   where hour >= '2026-10-01 00:00+05:30' order by station_id, hour`,
)
const byStation = new Map<number, Map<number, Reading>>()
for (const row of readings) {
  const series = byStation.get(row.station_id) ?? new Map<number, Reading>()
  series.set(row.hour.getTime(), { hour: row.hour.getTime(), pm25: row.pm25, stuck: row.stuck })
  byStation.set(row.station_id, series)
}
const stations = [...byStation.keys()]
const first = Date.parse("2026-10-01T00:00:00+05:30")
const span = (Date.parse("2026-12-27T00:00:00+05:30") - first) / HOUR

const valuesFor = (station: number, from: number, length: number) => {
  const series = byStation.get(station)!
  const values: number[] = []
  for (let index = 0; index < length; index++) {
    const reading = series.get(from + index * HOUR)
    if (!reading?.pm25 || reading.pm25 <= 1 || reading.stuck) return null
    values.push(reading.pm25)
  }
  return values
}

const anywhere = (): Case | null => {
  const station = stations[pick(stations.length)]
  const length = 1 + pick(LONGEST)
  const from = first + pick(span) * HOUR
  const values = valuesFor(station, from - HOUR, length + 2)
  return values && { station, from, to: from + (length - 1) * HOUR, series: values.slice(1, -1) }
}

const worstHours = (): Case | null => {
  const station = stations[pick(stations.length)]
  const length = 1 + pick(LONGEST)
  const dayStart = first + pick(span) * HOUR
  const values = valuesFor(station, dayStart - HOUR, 26)
  if (!values) return null
  const day = values.slice(1, -1)
  if (Math.max(...day) < BUSY_DAY) return null
  const sums = Array.from({ length: 25 - length }, (_, index) => mean(day.slice(index, index + length)))
  const offset = sums.indexOf(Math.max(...sums))
  const from = dayStart + offset * HOUR
  return { station, from, to: from + (length - 1) * HOUR, day, series: day.slice(offset, offset + length) }
}

const collect = (make: () => Case | null) => {
  const cases: Case[] = []
  while (cases.length < CASES) {
    const next = make()
    if (next) cases.push(next)
  }
  return cases
}

const attempt = async (test: Case): Promise<Outcome> => {
  const hidden = test.series.map((_, index) => new Date(test.from + index * HOUR))
  const rebuilt = await rows<Rebuilt>("select * from rebuild($1, $2, $3, $4)", [test.station, new Date(test.from), new Date(test.to), hidden])
  const guesses = rebuilt.map((row) => {
    const truth = test.series[(row.hour.getTime() - test.from) / HOUR]
    return { truth, line: row.line, estimate: row.estimate, inside: truth >= row.low && truth <= row.high }
  })
  return { guesses, test, high: Math.max(0, ...rebuilt.map((row) => row.high)) }
}

const error = (guesses: Guess[], key: "line" | "estimate") => median(guesses.map((guess) => Math.abs(guess[key] - guess.truth) / guess.truth))

const summarise = (outcomes: Outcome[]) => {
  const guesses = outcomes.flatMap((outcome) => outcome.guesses)
  const complete = outcomes.filter(({ guesses: found, test }) => test.day && found.length === test.series.length)
  const daily = complete.map(({ guesses: found, test }) => {
    const truth = mean(test.day!)
    const hiddenTotal = test.series.reduce((sum, value) => sum + value, 0)
    const left = truth * 24 - hiddenTotal
    return {
      dropped: left / (24 - test.series.length) / truth - 1,
      rebuilt: (left + found.reduce((sum, guess) => sum + guess.estimate, 0)) / 24 / truth - 1,
    }
  })
  return {
    cases: outcomes.length,
    hours: guesses.length,
    error: round(error(guesses, "estimate")),
    line_error: round(error(guesses, "line")),
    wins: round(mean(guesses.map((guess) => Number(Math.abs(guess.estimate - guess.truth) < Math.abs(guess.line - guess.truth))))),
    band: round(mean(guesses.map((guess) => Number(guess.inside)))),
    band_above_700: round(mean(guesses.filter((guess) => guess.truth > 700).map((guess) => Number(guess.inside)))),
    hours_above_700: guesses.filter((guess) => guess.truth > 700).length,
    flagged_off_scale: round(mean(outcomes.map((outcome) => Number(outcome.high >= SCALE_LIMIT)))),
    ...(daily.length && {
      days: daily.length,
      day_dropped: round(mean(daily.map((day) => day.dropped))),
      day_rebuilt: round(mean(daily.map((day) => day.rebuilt))),
      day_error_dropped: round(mean(daily.map((day) => Math.abs(day.dropped)))),
      day_error_rebuilt: round(mean(daily.map((day) => Math.abs(day.rebuilt)))),
    }),
    sample: guesses.filter((_, index) => index % Math.ceil(guesses.length / 600) === 0).map((guess) => [Math.round(guess.truth), Math.round(guess.estimate), Math.round(guess.line)]),
  }
}

const save = async (test: string, result: object) => {
  await rows("insert into scores (test, result) values ($1, $2) on conflict (test) do update set result = excluded.result, measured_at = now()", [test, result])
  console.log(test, { ...result, sample: undefined })
}

await save("anywhere", summarise(await inParallel(collect(anywhere), attempt)))
await save("worst_hours", summarise(await inParallel(collect(worstHours), attempt)))

const [night] = await rows<object>(`
  select count(*)::int as blank,
    count(*) filter (where b.verdict = 'off_scale')::int as off_scale,
    count(*) filter (where s.agency = 'DPCC')::int as dpcc_blank,
    count(*) filter (where s.agency = 'DPCC' and b.verdict = 'off_scale')::int as dpcc_off_scale
  from rebuilt b join stations s on s.id = b.station_id left join readings r using (station_id, hour)
  where public.reason_for(b.verdict, r.pm25) <> 'stuck' and b.hour between '2026-11-08 19:00+05:30' and '2026-11-09 08:00+05:30'`)
await save("diwali_night", night)

const released = await rows<object>(`
  select s.name, r.pm25 as released, round(b.estimate)::int as estimate, round(b.high)::int as high, b.verdict
  from released r join stations s on s.id = r.station_id left join rebuilt b using (station_id, hour) order by r.pm25 desc`)
await save("released_peaks", { peaks: released })
console.table(released)
await pool.end()
