import { ArrowRight } from "@phosphor-icons/react"
import Lenis from "lenis"
import "lenis/dist/lenis.css"
import { useEffect, useMemo, useRef } from "react"
import { Footer, Nav } from "../components/Chrome"
import { HideHours } from "../components/HideHours"
import { Proof } from "../components/Proof"
import { Refuse } from "../components/Refuse"
import { Replay } from "../components/Replay"
import { SameBox } from "../components/SameBox"
import { Failed } from "../components/States"
import { fetchBundledNight } from "../lib/backend"
import { prefersStillness, useLoad } from "../lib/hooks"
import { mount } from "../lib/mount"
import { blankWhileRunning, stationAverage, countedAt, recordedAt, totalBlank } from "../lib/night"
import "../styles/landing.css"

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

const Landing = () => {
  const scroller = useRef<Lenis | null>(null)
  const { data: night, error, retry } = useLoad(fetchBundledNight, "night")

  useEffect(() => {
    if (prefersStillness()) return
    const lenis = new Lenis({ autoRaf: true, anchors: true })
    scroller.current = lenis
    return () => lenis.destroy()
  }, [])

  const totals = useMemo(() => {
    if (!night) return null
    const measured = night.stations.filter((station) => station.pm25.some((value) => value !== null))
    return {
      blank: totalBlank(night),
      running: blankWhileRunning(night),
      left: Math.round(mean(measured.map((station) => stationAverage(station, recordedAt)))),
      counted: Math.round(mean(measured.map((station) => stationAverage(station, countedAt)))),
    }
  }, [night])

  return (
    <>
      <Nav page="home" />
      <main>
        {error && <Failed what="Diwali night" retry={retry} />}
        {night && totals && (
          <>
            <Replay night={night} scroller={scroller} />
            <SameBox night={night} running={totals.running} blank={totals.blank} />
            <HideHours night={night} />
            <Proof />
            <Refuse night={night} />
            <section className="closing">
              <div className="wrap">
                <p className="closing-count">
                  <span>{totals.left}</span>
                  <ArrowRight />
                  <span className="closing-more">{totals.counted}</span>
                </p>
                <h2>The same 24 hours, noon to noon, before and after counting what went missing.</h2>
                <p>Average µg/m³ across {night.stations.length} stations. Every off-scale hour is counted as exactly 1,000, so the true figure is higher.</p>
                <a className="button button-solid" href="/desk/">
                  Check any other night
                </a>
              </div>
            </section>
          </>
        )}
      </main>
      <Footer />
    </>
  )
}

mount(<Landing />)
