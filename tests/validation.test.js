import assert from 'node:assert/strict'
import test from 'node:test'
import { predictStatement } from '../scripts/evaluate.js'
import { eligible, selectSetting, validationSettings } from '../scripts/validation.js'

test('the full grid uses each history and multiplier and strict amount cutoffs', () => {
  const rows = [6, 2, 1, 5, 3, 4].map(day => ({
    transaction_id: String(day),
    timestamp: `2026-01-0${day}T09:00:00+05:30`,
    description: 'Glowgrid Power',
    channel: 'UPI',
    amount_paise: day === 6 ? 300000 : 100000,
  }))
  const predictions = predictStatement(rows, validationSettings)
  const last = predictions[0]
  assert.equal(last.majority.category, 'Food')
  assert.equal(last.rules.category, 'Bills')
  assert.equal(Object.keys(last.anomalies).length, 18)
  for (const history of [2, 3, 5]) {
    for (const multiplier of [2, 3, 4]) {
      const id = `${history} prior, ${multiplier}×`
      assert.equal(last.anomalies[id].flagged, multiplier === 2)
      for (const row of predictions) {
        assert.equal(row.anomalies[id].status === 'insufficient history', Number(row.transaction_id) <= history)
      }
    }
  }
  for (const cutoff of [250, 500, 1000, 1500, 2000, 3000, 5000, 10000, 20000]) {
    const pair = rows.slice(0, 2).map((row, i) => ({ ...row, amount_paise: cutoff * 100 + i }))
    const [equal, above] = predictStatement(pair, validationSettings)
    assert.deepEqual(equal.anomalies['Over ₹' + cutoff], { flagged: false })
    assert.deepEqual(above.anomalies['Over ₹' + cutoff], { flagged: true })
  }
})

function candidate(pooled = {}, counts = [5, 10, 15], worst = 0.5) {
  return {
    pooled: { flags: 30, recall: 0.25, precision: 0.75, ...pooled },
    perSeed: counts.map((flags, i) => ({ flags, precision: i === 0 ? worst : 0.8 })),
  }
}

test('both flag floors and recall are inclusive and never relaxed for a weak grid', () => {
  const boundary = candidate()
  const rejected = [
    candidate({ flags: 29, precision: 1 }, [5, 10, 14]),
    candidate({ precision: 1 }, [4, 11, 15]),
    candidate({ recall: 0.24999 }),
    candidate({ recall: null }),
    candidate({ flags: 0, precision: null }, [0, 0, 0]),
  ]
  assert.ok(eligible(boundary))
  assert.equal(selectSetting(rejected), null)
  assert.equal(selectSetting([...rejected, boundary]), boundary)
})

test('selection uses unrounded precision, recall, weakest seed precision and stable candidate order', () => {
  const first = candidate()
  const betterSeed = candidate({}, undefined, 0.6)
  const moreRecall = candidate({ recall: 0.5 })
  const morePrecision = candidate({ precision: 0.75001 })
  assert.equal(selectSetting([first, candidate()]), first)
  assert.equal(selectSetting([first, betterSeed]), betterSeed)
  assert.equal(selectSetting([betterSeed, moreRecall]), moreRecall)
  assert.equal(selectSetting([moreRecall, morePrecision]), morePrecision)
})
