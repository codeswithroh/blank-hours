<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/mark-on-dark.svg">
    <img src="brand/mark-on-light.svg" width="96" alt="Blank Hours logo: a ring of nine dots, two of them empty">
  </picture>
  <h1>Blank Hours</h1>
  <p><b>Delhi's worst pollution hours are missing from the record. This finds them and rebuilds them.</b></p>
  <p><a href="https://blank-hours.amplify.app"><b>Open the live site</b></a> &nbsp;·&nbsp; <a href="https://youtu.be/tWfbbWjowNQ"><b>Watch the 100 second video</b></a></p>
  <p>
    <img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-0a1216">
    <img alt="AWS Amplify Gen 3" src="https://img.shields.io/badge/AWS_Amplify-Gen_3-ff8f21">
    <img alt="Postgres 17" src="https://img.shields.io/badge/Postgres-17-3f6673">
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7-3f6673">
  </p>
</div>

![The Blank Hours home page. The headline reads: Delhi's worst hours are blank.](docs/screens/hero.jpg)

## Contents

- [Why it exists](#why-it-exists)
- [What you can do](#what-you-can-do)
- [How a blank hour is rebuilt](#how-a-blank-hour-is-rebuilt)
- [How accurate it is](#how-accurate-it-is)
- [Where it fails](#where-it-fails)
- [What AWS Amplify does here](#what-aws-amplify-does-here)
- [Run it yourself](#run-it-yourself)
- [Project layout](#project-layout)
- [Data and credits](#data-and-credits)

## Why it exists

Delhi's official dust monitors report PM2.5 from 0 to 1,000 µg/m³. On Diwali night, 8 November 2026, the air at many stations went higher than that. The public record for those hours is empty, so an average of what is left makes the night look cleaner than it was.

Across 59 stations we count 193 blank station-hours between noon that day and noon the next. In 179 of them the station's gas sensors kept reporting and only the dust sensor was silent. On other nights that season, the same pattern shows up in about 1.5% of all station-hours.

## What you can do

**Watch the night.** Scroll or press play, and stations go blank across the map hour by hour.

![A halftone map of Delhi at midnight with 30 of 59 stations blank](docs/screens/midnight.jpg)

**Hide hours and check the rebuild.** Drag across a station that stayed on. The database rebuilds those hours without seeing them, then you reveal the real readings and see how far off it was.

![Seven hidden hours at Jahangirpuri with the rebuild, its range and the real readings](docs/screens/hide.jpg)

**Look at any night.** The desk covers autumn 2025 and 2026. Filter by reason, sort stations, open one hour, copy a sentence you can quote, or download the night as CSV.

![The desk, with a grid of stations and hours and the likely reason for each blank](docs/screens/desk.jpg)

**Try to change a reading.** One button sends a real write to the readings table. The database refuses it.

## How a blank hour is rebuilt

1. Draw a straight line from the last reading before the gap to the first one after it.
2. Do the same for every neighbour, and measure how far each neighbour's real reading sat above or below its own line.
3. Average those shifts, counting near neighbours more than far ones.
4. Move this station's line by that amount.

```text
weight   = exp(-distance in km / 8)
estimate = line × exp(1.073 × weighted neighbour shift + 0.033)
```

It needs at least five neighbours reporting, and it leaves gaps longer than a day alone. The whole method is one SQL function in [`migrations/20261228161000_rebuild.sql`](migrations/20261228161000_rebuild.sql). A larger trained model did barely better on the same test, so we kept the one you can check by hand.

Each blank hour also gets a likely reason:

| Reason | What we saw |
| --- | --- |
| Off the scale | The gas sensors kept reporting, and our range passes 1,000 somewhere in the gap |
| Dust sensor silent | The gas sensors kept reporting, but nothing points past 1,000 |
| Station dark | Most of the gas sensors stopped too |
| Faulty reading | The record has a number, but it is near zero between normal readings or repeats for four hours or more |

These describe instruments. They say nothing about anyone's intent.

## How accurate it is

The numbers in the formula were set on autumn 2025. The test hides known hours from autumn 2026 and rebuilds them with the same function the site uses.

| | Hours hidden anywhere | Worst hours of bad days |
| --- | --- | --- |
| Hours tested | 7,501 | 7,876 |
| Typical miss, our rebuild | 11.5% | 12.5% |
| Typical miss, straight line | 16.5% | 23.5% |
| Hours where ours was closer | 61.6% | 77.1% |
| Real reading fell inside our range | 90.8% | 88.9% |

When the worst hours of a bad day are dropped, the day's average reads 18.7% too low. With those hours rebuilt it reads 5.4% too low.

`npm run score` repeats the whole test.

## Where it fails

- Past 1,000 it badly underestimates. Mundka's peak was later published as 3,744 µg/m³ and our raw estimate was 1,277. The site therefore says "at least 1,000" and never quotes the raw number as the answer.
- Above 700 our range is too narrow. It catches the real reading 57% of the time.
- For gaps of three hours or less on an ordinary day, a straight line does about as well.
- We decided to give a whole gap one reason after looking at Diwali night 2026, so that night is not an independent test of the reasons.
- Averages are plain averages in µg/m³. They are not the official AQI.

Rebuilt hours are estimates. Do not use them as official readings.

## What AWS Amplify does here

- **Amplify hosting** serves three static pages built by Vite.
- **The Postgres backend** holds about 224,000 station-hours and runs every rebuild. The browser calls the `rebuild` function directly, so there is no server of ours in between.
- **Row level security** makes the readings public to read and closed to change. The write button on the site proves it in front of you.
- **The Amplify skill for Claude Code** guided the backend and its migrations. Dated notes are in [`docs/toolkit.md`](docs/toolkit.md).

## Run it yourself

You need Node 22.18 or later and Docker.

```bash
npm install
npm run local
export DATABASE_URL=postgres://postgres:local@localhost:5433/postgres
npm run migrate
npm run load data/2025.csv.gz data/2026.csv.gz
npm run refresh 2025-10-01 2025-12-31
npm run refresh 2026-10-01 2026-12-27
npm run score
npm run dev
```

Loading and rebuilding both seasons takes about a minute, and the full accuracy test takes about two more. Once the data is in, `npm test` checks that the rebuild cannot see hidden readings and that visitors cannot change anything.

To put your own copy online, sign in with the AWS CLI and run:

```bash
aws amplifygen3 create
aws amplifygen3 deploy -e production
npm run cloud production load data/2025.csv.gz data/2026.csv.gz
npm run cloud production refresh 2025-10-01 2025-12-31
npm run cloud production refresh 2026-10-01 2026-12-27
npm run cloud production score
```

`npm run cloud` runs any data script against a deployed database with a short-lived login. Ours took about 30 minutes to load, rebuild and score.

To fetch other dates, run `npm run pull 2024-10-01 2024-12-31 data/2024.csv.gz`.

## Project layout

```text
migrations/   tables, access rules, the rebuild, and the views the site reads
scripts/      pull from OpenAQ, load, rebuild, score, make the logo
data/         59 stations and two seasons of hourly averages
src/pages/    landing, desk and method
src/components, src/lib, src/styles
local/        Postgres and its API for your own machine
tests/        checks that run against the database
```

## Data and credits

- Hourly averages are made from the [OpenAQ archive](https://registry.opendata.aws/openaq/) on AWS. The monitors belong to CPCB, DPCC, IMD, IITM, UPPCB and HSPCB.
- The eight later-published peaks were reported by [Business Today](https://www.businesstoday.in/india/story/delhis-diwali-air-hit-3744-as-125-pollution-readings-went-missing-from-cpcb-records-heres-what-the-data-shows-566582-2026-11-10) and [The Pioneer](https://dailypioneer.com/india/missing-diwali-night-pollution-data-updated-reveals-pm25-levels-40-times-above-limit) as provisional figures.
- Map outlines are from [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Type is Redaction and Instrument Sans. Icons are Phosphor.

Code is under the [MIT licence](LICENSE). The readings keep the terms of their original sources.
