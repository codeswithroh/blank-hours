import type { Night, Station, Verdict } from "./types"

export const SCALE_LIMIT = 1000

export const REASONS: Record<Verdict, { label: string; detail: string }> = {
  off_scale: {
    label: "Off the scale",
    detail: "The rest of the station kept reporting and the neighbours point past 1,000.",
  },
  dust_silent: {
    label: "Dust sensor silent",
    detail: "The rest of the station kept reporting, but nothing points past 1,000.",
  },
  station_dark: {
    label: "Station dark",
    detail: "Almost everything at the station stopped. Power, network or maintenance.",
  },
  stuck: {
    label: "Faulty reading",
    detail: "The record has a number, but it is near zero or repeats for four hours or more, so we do not trust it.",
  },
}

const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0)
const present = (value: number | null): value is number => value !== null

export const isBlank = (station: Station, hour: number) => station.pm25[hour] === null

export const recordedAt = (station: Station, hour: number) => (station.verdict[hour] === "stuck" ? null : station.pm25[hour])

export const countedAt = (station: Station, hour: number) => {
  const recorded = recordedAt(station, hour)
  if (recorded !== null) return recorded
  return station.verdict[hour] === "off_scale" ? SCALE_LIMIT : station.estimate[hour]
}

export const averageAt = (night: Night, hour: number, read: typeof recordedAt) =>
  mean(night.stations.map((station) => read(station, hour)).filter(present))

export const averagesOf = (night: Night, read: typeof recordedAt) =>
  Array.from({ length: night.hours }, (_, hour) => averageAt(night, hour, read))

export const blankAt = (night: Night, hour: number) => night.stations.filter((station) => isBlank(station, hour)).length

export const stationAverage = (station: Station, read: typeof recordedAt) =>
  mean(station.pm25.map((_, hour) => read(station, hour)).filter(present))

export const countVerdict = (station: Station, verdict: Verdict) => station.verdict.filter((value) => value === verdict).length

export const totalBlank = (night: Night) => night.stations.flatMap((station) => station.pm25).filter((value) => value === null).length

export const blankWhileRunning = (night: Night) =>
  night.stations.flatMap((station) => station.pm25.map((value, hour) => value === null && station.running[hour])).filter(Boolean).length
