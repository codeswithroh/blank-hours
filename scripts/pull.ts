import { createWriteStream, readFileSync } from "node:fs"
import { gunzipSync, createGzip } from "node:zlib"

type Station = { id: number }
type Bucket = { sum: number; count: number }

const ARCHIVE = "https://openaq-data-archive.s3.amazonaws.com/records/csv.gz"
const COLUMNS = ["pm25", "pm10", "no", "no2", "so2", "co", "o3"] as const
const DUST = ["pm25", "pm10"]
const DUST_LIMIT = 1000
const WORKERS = 64
const HOUR = 3_600_000
const HALF_HOUR = HOUR / 2
const DAY = 24 * HOUR

const [from, to, output] = process.argv.slice(2)
if (!from || !to || !output) throw new Error("usage: pull.ts <from> <to> <output.csv.gz>")

const stations: Station[] = JSON.parse(readFileSync("data/stations.json", "utf8"))
const days = Array.from(
  { length: (Date.parse(to) - Date.parse(from)) / DAY + 1 },
  (_, index) => new Date(Date.parse(from) + index * DAY).toISOString().slice(0, 10),
)
const jobs = stations.flatMap(({ id }) => days.map((day) => ({ id, day })))
const buckets = new Map<string, Map<string, Bucket>>()

const fileUrl = (id: number, day: string) => {
  const [year, month] = day.split("-")
  return `${ARCHIVE}/locationid=${id}/year=${year}/month=${month}/location-${id}-${day.replaceAll("-", "")}.csv.gz`
}

const fetchDay = async (id: number, day: string, attempt = 0): Promise<string | null> => {
  try {
    const response = await fetch(fileUrl(id, day))
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`${response.status}`)
    return gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8")
  } catch (error) {
    if (attempt === 4) throw error
    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt))
    return fetchDay(id, day, attempt + 1)
  }
}

const addRows = (id: number, csv: string) => {
  for (const line of csv.split("\n").slice(1)) {
    const [time, , , parameter, , reading] = line.replaceAll('"', "").split(",").slice(-6)
    const value = Number(reading)
    if (!COLUMNS.includes(parameter as (typeof COLUMNS)[number]) || !(value > 0)) continue
    if (DUST.includes(parameter) && value > DUST_LIMIT) continue
    const hour = new Date(Math.floor((Date.parse(time) - HALF_HOUR) / HOUR) * HOUR + HALF_HOUR).toISOString()
    const key = `${id},${hour}`
    const row = buckets.get(key) ?? new Map<string, Bucket>()
    const bucket = row.get(parameter) ?? { sum: 0, count: 0 }
    bucket.sum += value
    bucket.count += 1
    row.set(parameter, bucket)
    buckets.set(key, row)
  }
}

const worker = async () => {
  for (let job = jobs.pop(); job; job = jobs.pop()) {
    const csv = await fetchDay(job.id, job.day)
    if (csv) addRows(job.id, csv)
  }
}

await Promise.all(Array.from({ length: WORKERS }, worker))

const mean = (bucket?: Bucket) => (bucket ? (bucket.sum / bucket.count).toFixed(2) : "")
const gzip = createGzip()
gzip.pipe(createWriteStream(output))
gzip.write(`station_id,hour,${COLUMNS.join(",")}\n`)
for (const key of [...buckets.keys()].sort()) {
  gzip.write(`${key},${COLUMNS.map((column) => mean(buckets.get(key)!.get(column))).join(",")}\n`)
}
gzip.end()
console.log(`${buckets.size} station hours`)
