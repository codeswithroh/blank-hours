import { inParallel, pool, rows } from "./database.ts"

const DAY = 86_400_000
const CHUNK = 5

const [from, to] = process.argv.slice(2)
if (!from || !to) throw new Error("usage: refresh.ts <from> <to>")

const start = Date.parse(`${from}T00:00:00+05:30`)
const end = Date.parse(`${to}T23:00:00+05:30`)
const chunks = Array.from({ length: Math.ceil((end - start) / DAY / CHUNK) }, (_, index) => ({
  from: new Date(start + index * CHUNK * DAY),
  to: new Date(Math.min(start + (index + 1) * CHUNK * DAY - DAY / 24, end)),
}))

const saved = await inParallel(chunks, async (chunk) => {
  const [row] = await rows<{ saved: number }>("select private.refresh_rebuilt($1, $2) as saved", [chunk.from, chunk.to])
  return row.saved
})
console.log(`${saved.reduce((sum, count) => sum + count, 0)} blank hours rebuilt`)
await pool.end()
