import { mkdirSync, writeFileSync } from "node:fs"
import { MARK_DOTS } from "../src/lib/mark.ts"

const dots = (solid: string, ring: string) =>
  MARK_DOTS.map(({ x, y, radius, hollow }) =>
    hollow
      ? `<circle cx="${x}" cy="${y}" r="${(radius - 1.2).toFixed(2)}" fill="none" stroke="${ring}" stroke-width="2.4"/>`
      : `<circle cx="${x}" cy="${y}" r="${radius}" fill="${solid}"/>`,
  ).join("")

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>\n`

mkdirSync("brand", { recursive: true })
writeFileSync("brand/mark-on-dark.svg", svg(dots("#f3ecd6", "#ff8f21")))
writeFileSync("brand/mark-on-light.svg", svg(dots("#0a1216", "#c85a00")))
writeFileSync("public/favicon.svg", svg(`<rect width="64" height="64" rx="14" fill="#0a1216"/><g transform="translate(6.4 6.4) scale(.8)">${dots("#f3ecd6", "#ff8f21")}</g>`))
