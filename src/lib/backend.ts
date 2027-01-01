import { createClient } from "@aws-amplifygen3/backend-client-js"
import type { BlankNight, Instruments, Night, Rebuilt, Scores } from "./types"

const backend = createClient(__BACKEND_URL__ || window.location.origin, __BACKEND_KEY__)

const TESTS: (keyof Scores)[] = ["anywhere", "worst_hours", "diwali_night", "released_peaks"]

type Answer = { data: unknown; error: { code?: string; message: string } | null }

const unwrap = async <Result>(request: PromiseLike<Answer>) => {
  const { data, error } = await request
  if (error) throw new Error(error.message)
  return data as Result
}

export const fetchNight = (from: string, to: string) => unwrap<Night>(backend.rpc("night", { p_from: from, p_to: to }))

export const fetchBundledNight = async (): Promise<Night> => (await fetch("/night.json")).json()

export const fetchBlankNights = () => unwrap<BlankNight[]>(backend.rpc("blank_nights", { p_limit: 60 }))

export const fetchInstruments = (station: number, from: string, to: string) =>
  unwrap<Instruments[]>(backend.rpc("instruments", { p_station: station, p_from: from, p_to: to }))

const askTwice = <Result>(ask: () => Promise<Result>) => ask().catch(ask)

export const rebuildHidden = (station: number, hidden: string[]) =>
  askTwice(() => unwrap<Rebuilt[]>(backend.rpc("rebuild", { p_station: station, p_from: hidden[0], p_to: hidden[hidden.length - 1], p_hidden: hidden })))

export const fetchScores = async () => {
  const rows = await unwrap<{ test: string; result: unknown }[]>(backend.from("scores").select("test, result"))
  const scores = Object.fromEntries(rows.map(({ test, result }) => [test, result]))
  if (TESTS.some((test) => !scores[test])) throw new Error("Test results are missing")
  return scores as Scores
}

export const tryToOverwrite = async (station: number, hour: string, pm25: number) => {
  const { error, status } = await backend.from("readings").update({ pm25 }).eq("station_id", station).eq("hour", hour)
  return { status, code: error?.code ?? "", message: error?.message ?? "" }
}
