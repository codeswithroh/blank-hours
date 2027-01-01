import { execFileSync, spawnSync } from "node:child_process"

const [environment, script, ...options] = process.argv.slice(2)
if (!environment || !script) throw new Error("usage: cloud.ts <environment> <npm script> [...]")

const { uri } = JSON.parse(
  execFileSync("aws", ["amplifygen3", "db", "token", "--env", environment, "--output", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }),
)
const address = new URL(uri)
address.searchParams.delete("sslrootcert")

const { status } = spawnSync("npm", ["run", script, "--", ...options], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: address.href },
})
process.exit(status ?? 1)
