import assert from 'node:assert/strict'
import test from 'node:test'
import { dateLabel, noFlagsMessage, periodLabel } from '../src/view.js'

test('the empty flag list distinguishes no amount checks from checks with no flags', () => {
  assert.match(noFlagsMessage(1, 1), /^No amounts were checked\..*history/)
  assert.equal(noFlagsMessage(4, 3), 'Checked 1 of 4 payments. No amounts were flagged.')
  assert.equal(noFlagsMessage(6, 0), 'Checked 6 of 6 payments. No amounts were flagged.')
})

test('dates and ranges identify India Standard Time across local date boundaries', () => {
  const first = { timestamp: '2026-03-31T22:00:00Z' }
  const last = { timestamp: '2026-05-01T00:30:00+0800' }
  assert.equal(dateLabel(first), '1 Apr 2026 IST')
  assert.equal(dateLabel(last), '30 Apr 2026 IST')
  assert.equal(periodLabel([last, first]), '1 Apr 2026 – 30 Apr 2026 · India Standard Time (IST)')
  assert.equal(periodLabel([last]), '30 Apr 2026 · India Standard Time (IST)')
})
