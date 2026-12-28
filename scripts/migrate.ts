import { readdirSync, readFileSync } from "node:fs"
import { pool } from "./database.ts"

for (const file of readdirSync("migrations").sort()) {
  await pool.query(readFileSync(`migrations/${file}`, "utf8"))
  console.log(file)
}
await pool.query("notify pgrst, 'reload schema'")
await pool.end()
