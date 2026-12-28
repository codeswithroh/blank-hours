import { LockKey, PencilSimpleLine } from "@phosphor-icons/react"
import { useState } from "react"
import { tryToOverwrite } from "../lib/backend"
import { addHours, hourLabel } from "../lib/time"
import type { Night } from "../lib/types"
import { Failed } from "./States"

const STATION = 6358
const HOUR = 11

type Reply = { status: number; code: string; message: string }

export const Refuse = ({ night }: { night: Night }) => {
  const station = night.stations.find(({ id }) => id === STATION)!
  const real = Math.round(station.pm25[HOUR]!)
  const [value, setValue] = useState(40)
  const [reply, setReply] = useState<Reply | null>(null)
  const [state, setState] = useState<"ready" | "sending" | "failed">("ready")

  const send = async () => {
    setState("sending")
    setReply(null)
    try {
      const answer = await tryToOverwrite(STATION, addHours(night.from, HOUR), value)
      setReply(answer.code ? answer : null)
      setState(answer.code ? "ready" : "failed")
    } catch {
      setState("failed")
    }
  }

  return (
    <section className="refuse">
      <div className="wrap refuse-grid">
        <div>
          <h2>Try to clean up the record.</h2>
          <p className="lead">
            {station.name} read {real} at {hourLabel(addHours(night.from, HOUR))} on Diwali night. Give it a nicer number.
          </p>
          <p>Measured hours and rebuilt hours live in separate tables. Visitors can read both and change neither, and the database enforces that, not this page.</p>
        </div>
        <div className="refuse-panel">
          <label htmlFor="forged">
            <span>New reading</span>
            <strong>
              {value} <small>µg/m³</small>
            </strong>
          </label>
          <input id="forged" type="range" min="10" max="1000" value={value} onChange={(event) => setValue(Number(event.target.value))} />
          <button className="button button-solid" onClick={send} disabled={state === "sending"}>
            <PencilSimpleLine weight="bold" /> {state === "sending" ? "Sending" : "Overwrite the reading"}
          </button>
          <div className="refuse-reply" aria-live="polite">
            {state === "failed" && <Failed what="The answer" retry={send} />}
            {reply && (
              <div className="refused">
                <LockKey weight="fill" />
                <p>
                  <strong>Refused by the database.</strong> Still {real}.
                  <code>
                    {reply.status} {reply.code} {reply.message}
                  </code>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
