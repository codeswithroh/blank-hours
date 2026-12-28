const HOUR = 3_600_000
const ZONE = "Asia/Kolkata"

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, ...options })
  return (time: string | number) => formatter.format(new Date(time))
}

const clock = format({ hour: "numeric", hour12: true })

export const addHours = (time: string, hours: number) => new Date(Date.parse(time) + hours * HOUR).toISOString()
export const hourLabel = (time: string | number) => clock(time).toUpperCase().replace(/\s/g, " ")
export const dayLabel = format({ day: "numeric", month: "long", year: "numeric" })
export const shortDay = format({ day: "numeric", month: "short" })
export const noonOf = (date: string) => `${date}T12:00:00+05:30`
export const nightLabel = (date: string) => dayLabel(noonOf(date))
