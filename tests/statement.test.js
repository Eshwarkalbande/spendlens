import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { accountsFor, seeds } from '../scripts/accounts.js'
import { renderAccount } from '../scripts/generate.js'
import { generateHistory } from '../scripts/history.js'
import { analyzeStatement, filterRows, formatINR } from '../src/core/statement.js'

const header = 'transaction_id,timestamp,description,channel,amount_inr'
const sample = readFileSync(new URL('../samples/demo.csv', import.meta.url))

test('category totals match the original spend on every generated development account', () => {
  for (const seed of seeds) {
    for (const account of accountsFor(seed).filter(account => account.split === 'dev')) {
      const events = generateHistory(account)
      const { csv } = renderAccount(account, events)
      const result = analyzeStatement(csv)
      const context = seed + '/' + account.name
      assert.equal(result.ok, true, context)
      const spent = events.reduce((sum, event) => sum + BigInt(event.amount), 0n)
      assert.equal(result.total, spent, context)
      assert.equal(result.breakdown.reduce((sum, bucket) => sum + bucket.amount, 0n), spent, context)
      assert.equal(result.breakdown.reduce((sum, bucket) => sum + bucket.count, 0), events.length, context)
    }
  }
})

test('each category and its guesses reconcile with the payments shown by the filters', () => {
  const { breakdown, rows, total, flags, insufficient } = analyzeStatement(sample)
  assert.equal(breakdown.length, 6)
  assert.equal(total, 29826020n)
  assert.equal(breakdown.reduce((sum, bucket) => sum + bucket.amount, 0n), total)
  for (const { category, amount, guessed, count } of breakdown) {
    const sum = status => filterRows(rows, { category, status })
      .reduce((value, row) => value + BigInt(row.amount_paise), 0n)
    assert.equal(filterRows(rows, { category }).length, count)
    assert.equal(sum(), amount)
    assert.equal(sum('guesses'), guessed)
  }
  assert.equal(breakdown.find(item => item.category === 'Food').guessed, 9487518n)
  assert.deepEqual(filterRows(rows, { status: 'flagged' }), flags)
  assert.ok(flags.length > 0 && flags.every(row => row.explanation))
  assert.equal(filterRows(rows, { status: 'insufficient history' }).length, insufficient)
  assert.equal(filterRows(rows, { category: 'Travel', search: ' MINT KITE ', status: 'flagged' }).length, 1)
})

test('guessed categories and flagged amounts can occur separately or together', () => {
  const csv = [header, ...['Cafe', 'Unknown'].flatMap(name =>
    [1, 2, 3, 4].map(day =>
      `${name}${day},2026-01-0${day}T10:00Z,${name},UPI,${day === 4 ? '50.00' : '10.00'}`))].join('\n')
  const { rows } = analyzeStatement(csv)
  const ids = status => filterRows(rows, { status }).map(row => row.transaction_id)
  assert.deepEqual(ids('guesses'), ['Unknown4', 'Unknown3', 'Unknown2', 'Unknown1'])
  assert.deepEqual(ids('flagged'), ['Cafe4', 'Unknown4'])
})

test('newest first uses actual instants, joins decisions by ID and treats descriptions as text', () => {
  const input = [header,
    'a,2026-04-01T13:00:00+05:30,Glowgrid Pwr,CARD,10.20',
    'b,2026-04-01T09:00:00Z,Glowgrid Power,UPI,0.01',
    'c,2026-04-01T08:00:00Z,<b>name</b>,NEFT,100.00',
  ].join('\n')
  const { rows, flags, insufficient } = analyzeStatement(input)
  assert.deepEqual(rows.map(row => [row.transaction_id, row.historyCount]), [['b', 1], ['c', 0], ['a', 0]])
  assert.equal(rows[1].description, '<b>name</b>')
  assert.equal(rows[1].needsReview, true)
  assert.equal(insufficient, 3)
  assert.deepEqual(flags, [])
  assert.deepEqual(filterRows(rows, { category: 'Food', status: 'flagged' }), [])
})

test('newest-first display keeps IDs ascending within exact ties across offsets', () => {
  const input = [header,
    'z,2026-04-01T10:00:00.1Z,Cafe,UPI,1.00',
    'b,2026-04-01T10:00:00.1001Z,Cafe,UPI,2.00',
    'a,2026-04-01T15:30:00.100+0530,Cafe,UPI,3.00',
    'c,2026-04-01T10:00:00.10010Z,Cafe,UPI,4.00',
  ].join('\n')
  const { rows } = analyzeStatement(input)
  assert.deepEqual(rows.map(row => [row.transaction_id, row.historyCount]), [
    ['b', 2], ['c', 2], ['a', 0], ['z', 0],
  ])
})

test('rupee totals stay exact beyond the safe integer range and format with Indian grouping', () => {
  const input = [header,
    'a,2026-04-01T12:00Z,Star Cinema,CARD,90071992547409.91',
    'b,2026-04-02T12:00Z,Star Cinema,CARD,1.12',
  ].join('\n')
  const { total, breakdown } = analyzeStatement(input)
  assert.equal(total, 9007199254741103n)
  assert.equal(formatINR(total), '₹9,00,71,99,25,47,411.03')
  assert.equal(formatINR(breakdown[0].guessed), '₹0.00')
  assert.equal(formatINR(1), '₹0.01')
})

test('bad input returns only parser diagnostics, with no old or partial results', () => {
  const result = analyzeStatement(sample.toString() + 'broken,row\n')
  assert.deepEqual(Object.keys(result).sort(), ['errors', 'ok'])
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.row === 129 && error.field === 'amount_inr'))
})
