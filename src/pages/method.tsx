import { Footer, Nav } from "../components/Chrome"
import { Failed, Skeleton } from "../components/States"
import { fetchScores } from "../lib/backend"
import { useLoad } from "../lib/hooks"
import { mount } from "../lib/mount"
import "../styles/method.css"

const percent = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`

const FORMULA = `line      = straight line between the last reading before the gap and the first after it
shift     = how far each neighbour moved from its own straight line in the same hour
weight    = exp(-distance in km / 8)
estimate  = line x exp(1.073 x weighted shift + 0.033)`

const Numbers = () => {
  const { data, error, retry } = useLoad(fetchScores, "scores")
  if (error) return <Failed what="The test results" retry={retry} />
  if (!data) return <Skeleton height={300} />
  const rows = [
    { label: "Hours hidden", read: (key: "anywhere" | "worst_hours") => data[key].hours.toLocaleString("en-IN") },
    { label: "Typical miss, our rebuild", read: (key: "anywhere" | "worst_hours") => percent(data[key].error, 1) },
    { label: "Typical miss, straight line", read: (key: "anywhere" | "worst_hours") => percent(data[key].line_error, 1) },
    { label: "Our rebuild was closer", read: (key: "anywhere" | "worst_hours") => percent(data[key].wins) },
    { label: "Real reading inside our range", read: (key: "anywhere" | "worst_hours") => percent(data[key].band, 1) },
    { label: "Wrongly called off the scale", read: (key: "anywhere" | "worst_hours") => percent(data[key].flagged_off_scale, 1) },
  ]
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">October to December 2026</th>
              <th scope="col">Gaps anywhere</th>
              <th scope="col">Worst hours of a bad day</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.read("anywhere")}</td>
                <td>{row.read("worst_hours")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        On Diwali night 2026, {data.diwali_night.dpcc_blank} hours at stations run by the Delhi Pollution Control Committee were blank between 7 PM and 8 AM.
        We call {data.diwali_night.dpcc_off_scale} of them off the scale. The committee later said every one of the 125 hours missing from the central record
        was above 1,000. Their list and ours do not cover exactly the same stations, so this is a check, not a score.
      </p>
    </>
  )
}

const Method = () => (
  <>
    <Nav page="method" />
    <main className="method wrap">
      <h1>How a blank hour gets rebuilt</h1>
      <p className="lead">
        A blank hour has a last reading before it and a first reading after it. Its neighbours were watching the same air in between. If they all rose above
        their own straight line, this station probably did too.
      </p>
      <pre>{FORMULA}</pre>
      <p>
        It is one SQL function in the database behind this site. We also trained a larger model on the same data. It was barely better, so we kept the one you
        can check with a calculator.
      </p>

      <h2>How we decide why an hour is blank</h2>
      <dl className="reasons">
        <div className="reason-off_scale">
          <dt>Off the scale</dt>
          <dd>Most of the station’s gas sensors kept reporting, and the top of our range passes 1,000 at some point in the gap.</dd>
        </div>
        <div className="reason-dust_silent">
          <dt>Dust sensor silent</dt>
          <dd>The gas sensors kept reporting, but nothing in the gap points past 1,000.</dd>
        </div>
        <div className="reason-station_dark">
          <dt>Station dark</dt>
          <dd>Most of the gas sensors stopped too.</dd>
        </div>
        <div className="reason-stuck">
          <dt>Faulty reading</dt>
          <dd>The record has a number, but it is near zero or came back for four hours or more. We treat it as blank and do not use it to rebuild others.</dd>
        </div>
      </dl>
      <p>
        This is an inference about instruments, not a finding about anyone’s intent. The Central Pollution Control Board has said its monitors measure from 0 to
        1,000 and that higher readings are not accepted as data.
      </p>

      <h2>How we tested it</h2>
      <p>
        We set the numbers in the formula on autumn 2025 and tested on autumn 2026. The test hides hours we do know, rebuilds them with the live function, and
        compares.
      </p>
      <Numbers />

      <h2>Where it fails</h2>
      <ul>
        <li>Past 1,000 it badly underestimates. Mundka’s published peak was 3,744 and our raw estimate was under 1,300. That is why the site says “at least 1,000”.</li>
        <li>Above 700 our range is too narrow and catches the real reading only a little over half the time.</li>
        <li>For gaps of three hours or less on an ordinary day, a straight line does about as well.</li>
        <li>We chose to give a whole gap one reason after looking at Diwali night 2026, so that night is not an independent test of the reasons.</li>
        <li>Gaps longer than a day, and hours with fewer than five neighbours reporting, are left blank.</li>
        <li>Averages here are plain averages in µg/m³. They are not the official AQI, and we do not try to reproduce it.</li>
      </ul>

      <h2>Data</h2>
      <p>
        Hourly averages for 59 stations in and around Delhi, October to December 2025 and 1 October to 27 December 2026, from the OpenAQ archive on AWS. The
        eight later-published peaks come from{" "}
        <a href="https://www.businesstoday.in/india/story/delhis-diwali-air-hit-3744-as-125-pollution-readings-went-missing-from-cpcb-records-heres-what-the-data-shows-566582-2026-11-10">
          Business Today
        </a>{" "}
        and{" "}
        <a href="https://dailypioneer.com/india/missing-diwali-night-pollution-data-updated-reveals-pm25-levels-40-times-above-limit">The Pioneer</a>. They were
        reported as provisional.
      </p>
    </main>
    <Footer />
  </>
)

mount(<Method />)
