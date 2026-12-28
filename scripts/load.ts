import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { inParallel, pool, rows } from "./database.ts"

const BATCH = 5000
const files = process.argv.slice(2)
if (!files.length) throw new Error("usage: load.ts <readings.csv.gz> [...]")

const stations = readFileSync("data/stations.json", "utf8")
await rows(
  `insert into public.stations (id, name, city, agency, lat, lon)
   select id, name, city, agency, lat, lon from json_populate_recordset(null::public.stations, $1)
   on conflict (id) do update set name = excluded.name, city = excluded.city, agency = excluded.agency, lat = excluded.lat, lon = excluded.lon`,
  [stations],
)

for (const file of files) {
  const [header, ...lines] = gunzipSync(readFileSync(file)).toString("utf8").trim().split("\n")
  const columns = header.split(",")
  const measured = columns.slice(2)
  const batches = Array.from({ length: Math.ceil(lines.length / BATCH) }, (_, index) => lines.slice(index * BATCH, (index + 1) * BATCH))
  await inParallel(batches, (batch) => {
    const records = batch.map((line) => {
      const cells = line.split(",")
      return Object.fromEntries(columns.map((column, index) => [column, cells[index] || null]))
    })
    return rows(
      `insert into public.readings (${columns.join(", ")})
       select ${columns.map((column) => `r.${column}`).join(", ")}
       from json_populate_recordset(null::public.readings, $1) r join public.stations s on s.id = r.station_id
       on conflict (station_id, hour) do update set ${measured.map((column) => `${column} = excluded.${column}`).join(", ")}`,
      [JSON.stringify(records)],
    )
  })
  console.log(`${file}: ${lines.length} station hours`)
}

await rows("select private.count_gas_sensors()")
await rows("select private.mark_stuck()")
await rows("select private.load_released()")
await rows("analyze public.readings")
await pool.end()
