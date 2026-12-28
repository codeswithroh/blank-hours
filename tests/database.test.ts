import assert from "node:assert/strict"
import { after, test } from "node:test"
import type pg from "pg"
import { pool, rows } from "../scripts/database.ts"

const STATION = 8235
const FROM = "2026-11-08 22:00+05:30"
const TO = "2026-11-09 02:00+05:30"
const HIDDEN = "array(select generate_series($2::timestamptz, $3::timestamptz, interval '1 hour'))"

const rolledBack = async (work: (client: pg.PoolClient) => Promise<void>) => {
  const client = await pool.connect()
  try {
    await client.query("begin")
    await work(client)
  } finally {
    await client.query("rollback")
    client.release()
  }
}

after(() => pool.end())

test("a rebuild never sees the readings it was told to hide", async () => {
  const rebuild = `select hour, estimate from rebuild($1, $2, $3, ${HIDDEN})`
  await rolledBack(async (client) => {
    const before = (await client.query(rebuild, [STATION, FROM, TO])).rows
    await client.query("update readings set pm25 = 7 where station_id = $1 and hour between $2 and $3", [STATION, FROM, TO])
    const afterwards = (await client.query(rebuild, [STATION, FROM, TO])).rows
    assert.equal(before.length, 5)
    assert.deepEqual(afterwards, before)
  })
})

for (const [action, sql] of [
  ["change a reading", "update readings set pm25 = 40 where station_id = 6358"],
  ["delete a reading", "delete from readings where station_id = 6358"],
  ["add a rebuilt hour", "insert into rebuilt values (6358, now(), 1, 1, 1, 9, 'off_scale')"],
  ["edit the test results", "update scores set result = '{}'"],
]) {
  test(`a visitor cannot ${action}`, async () => {
    await rolledBack(async (client) => {
      await client.query("set local role anon")
      await assert.rejects(client.query(sql), { code: "42501" })
    })
  })
}

test("a visitor can read and rebuild", async () => {
  await rolledBack(async (client) => {
    await client.query("set local role anon")
    const { rows: rebuilt } = await client.query(`select * from rebuild($1, $2, $3, ${HIDDEN})`, [STATION, FROM, TO])
    assert.equal(rebuilt.length, 5)
  })
})

test("no trusted reading has a rebuilt value beside it", async () => {
  const [{ clashes }] = await rows<{ clashes: number }>(
    "select count(*) as clashes from readings r join rebuilt b using (station_id, hour) where r.pm25 > 1 and not r.stuck",
  )
  assert.equal(clashes, 0)
})

test("every peak published later was marked off the scale", async () => {
  const verdicts = await rows<{ verdict: string }>("select b.verdict from released r left join rebuilt b using (station_id, hour)")
  assert.deepEqual(verdicts, Array.from({ length: 8 }, () => ({ verdict: "off_scale" })))
})
