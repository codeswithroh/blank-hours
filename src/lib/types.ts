export type Verdict = "off_scale" | "dust_silent" | "station_dark" | "stuck"

export type Station = {
  id: number
  name: string
  city: string
  agency: string
  lat: number
  lon: number
  pm25: (number | null)[]
  estimate: (number | null)[]
  low: (number | null)[]
  high: (number | null)[]
  running: boolean[]
  verdict: (Verdict | null)[]
}

export type Night = { from: string; hours: number; stations: Station[] }

export type Rebuilt = {
  hour: string
  line: number
  estimate: number
  low: number
  high: number
  neighbours: number
  gap_hours: number
}

export type Instruments = {
  hour: string
  pm25: number | null
  no: number | null
  no2: number | null
  so2: number | null
  co: number | null
  o3: number | null
}

export type BlankNight = { night: string; off_scale: number; blank: number; stations: number }

export type Score = {
  cases: number
  hours: number
  error: number
  line_error: number
  wins: number
  band: number
  band_above_700: number
  hours_above_700: number
  flagged_off_scale: number
  days?: number
  day_dropped?: number
  day_rebuilt?: number
  day_error_dropped?: number
  day_error_rebuilt?: number
  sample: [number, number, number][]
}

export type ReleasedPeak = { name: string; released: number; estimate: number; high: number; verdict: Verdict }

export type Scores = {
  anywhere: Score
  worst_hours: Score
  diwali_night: { blank: number; off_scale: number; dpcc_blank: number; dpcc_off_scale: number }
  released_peaks: { peaks: ReleasedPeak[] }
}
