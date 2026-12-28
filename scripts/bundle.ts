import { writeFileSync } from "node:fs"
import { pool, rows } from "./database.ts"

const [{ night }] = await rows<{ night: object }>("select night('2026-11-08 12:00+05:30', '2026-11-09 11:00+05:30') as night")
writeFileSync("public/night.json", JSON.stringify(night))
await pool.end()
