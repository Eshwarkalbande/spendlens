import assert from 'node:assert/strict'
import { mkdtempDisposableSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import Papa from 'papaparse'
import { accountsFor } from '../scripts/accounts.js'
import { fixtureSeeds as seeds } from './fixture-seeds.js'
import { renderAccount, writeSeed } from '../scripts/generate.js'
import { generateHistory, ordinaryHistory } from '../scripts/history.js'

const accounts = seeds.flatMap(accountsFor)
const columns = ['transaction_id', 'timestamp', 'description', 'channel', 'amount_inr']
const amount = /^(?:0|[1-9]\d*)\.\d{2}$/

function parse(csv) {
  const { data, meta, errors } = Papa.parse(csv, { header: true, skipEmptyLines: true })
  assert.deepEqual(errors, [])
  assert.deepEqual(meta.fields, columns)
  return data
}

test('same seed writes byte-identical statements and keys to separate folders', t => {
  const temp = mkdtempDisposableSync(join(tmpdir(), 'spendlens-'))
  t.after(() => temp.remove())
  const seed = seeds[0]
  const first = join(temp.path, 'first')
  const second = join(temp.path, 'second')
  writeSeed(first, seed)
  writeSeed(second, seed)
  const files = readdirSync(first, { recursive: true, withFileTypes: true })
  assert.equal(files.filter(file => file.isFile()).length, 100)
  for (const { split, name } of accountsFor(seed)) {
    for (const [folder, extension] of [['statements', '.csv'], ['keys', '.json']]) {
      const path = join(String(seed), split, folder, name + extension)
      assert.deepEqual(readFileSync(join(first, path)), readFileSync(join(second, path)))
    }
  }
  const sample = seeds.map(seed => {
    const [account] = accountsFor(seed)
    return renderAccount(account, generateHistory(account)).csv
  })
  assert.equal(new Set(sample).size, seeds.length)
})

test('six months of five-column UTF-8 statements include quoted descriptions and valid INR', () => {
  for (const account of accounts) {
    const { csv } = renderAccount(account, generateHistory(account))
    const rows = parse(csv)
    const months = new Set()
    let previous = 0
    assert.ok(rows.some(row => row.description.includes(',')))
    assert.equal(rows.some(row => /(\| VIA |PAY::)/.test(row.description)), account.split === 'test')
    for (const row of rows) {
      assert.match(row.transaction_id, /^tx_[a-z]{8}$/)
      assert.match(row.timestamp, /^2026-0[1-6]-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/)
      const time = Date.parse(row.timestamp)
      assert.ok(time >= previous)
      previous = time
      months.add(row.timestamp.slice(0, 7))
      assert.ok(row.description.trim())
      assert.ok(['UPI', 'CARD', 'NEFT'].includes(row.channel))
      assert.match(row.amount_inr, amount)
      assert.ok(Number(row.amount_inr) > 0)
    }
    assert.equal(months.size, 6)
  }
})

test('every transaction joins to exactly one complete answer with the original amount', () => {
  for (const account of accounts) {
    const events = generateHistory(account)
    const { csv, key } = renderAccount(account, events)
    const rows = parse(csv)
    const labels = JSON.parse(key)
    const byId = new Map(labels.map(label => [label.transaction_id, label]))
    assert.equal(byId.size, labels.length)
    assert.equal(rows.length, events.length)
    for (const [index, row] of rows.entries()) {
      const label = byId.get(row.transaction_id)
      assert.ok(byId.delete(row.transaction_id))
      const event = events[index]
      assert.equal(label.underlying_payee, event.payee.name)
      assert.equal(label.true_category, event.payee.category)
      assert.ok(['Food', 'Travel', 'Rent', 'Bills', 'Shopping', 'Other'].includes(label.true_category))
      assert.equal(label.reason, event.reason)
      assert.match(label.original_amount_inr, amount)
      assert.equal(Number(label.original_amount_inr.replace('.', '')), event.original)
      assert.equal(Number(row.amount_inr.replace('.', '')), event.amount)
      assert.equal(label.is_anomaly, event.amount > event.original)
    }
    assert.equal(byId.size, 0)
  }
})

test('planting anomalies changes only the amount column in the upload', () => {
  for (const account of accounts) {
    const visible = events => parse(renderAccount(account, events).csv)
      .map(({ amount_inr, ...rest }) => rest)
    assert.deepEqual(visible(generateHistory(account)), visible(ordinaryHistory(account)))
  }
})

test('no UPI handles or account-like numbers appear in statements or keys', () => {
  for (const account of accounts) {
    const { csv, key } = renderAccount(account, generateHistory(account))
    for (const text of [csv, key]) assert.doesNotMatch(text, /@|\d{8,}/)
    for (const row of parse(csv)) assert.doesNotMatch(row.description, /\d/)
    for (const label of JSON.parse(key)) assert.doesNotMatch(label.underlying_payee, /\d/)
  }
})
