const SITE = process.argv[2] ?? "https://blank-hours.amplify.app"
const MIDNIGHT = "2026-11-09T00:00:00+05:30"
const JAHANGIRPURI = 8235

const read = async (address: string, options?: RequestInit) => {
  const response = await fetch(address, options)
  if (!response.ok) throw new Error(`${address} answered ${response.status}`)
  return response.text()
}

const found = (text: string, pattern: RegExp) => text.match(pattern)?.[0]

const page = await read(SITE)
const scripts = [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(([, path]) => new URL(path, SITE).href)
const bundle = (await Promise.all(scripts.map((address) => read(address)))).join("\n")
const backend = found(bundle, /https:\/\/[\w-]+\.backend\.amplify\.app/)
const key = found(bundle, /eyJ[\w-]+\.[\w-]+\.[\w-]+/)
if (!backend || !key) throw new Error("The site's scripts hold no backend address")

const started = performance.now()
const rebuilt: { estimate: number }[] = JSON.parse(
  await read(`${backend}/rest/rpc/rebuild`, {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify({ p_station: JAHANGIRPURI, p_from: MIDNIGHT, p_to: MIDNIGHT, p_hidden: [MIDNIGHT] }),
  }),
)
if (rebuilt.length !== 1) throw new Error(`Expected one rebuilt hour, got ${rebuilt.length}`)
console.log(`${SITE} rebuilt an hour in ${Math.round(performance.now() - started)} ms`)
