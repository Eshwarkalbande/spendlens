import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { accountsFor, seeds } from '../scripts/accounts.js'
import { renderAccount } from '../scripts/generate.js'
import { generateHistory } from '../scripts/history.js'
import { parseStatement } from '../src/core/parse-statement.js'

test('the only demo asset is an unchanged synthetic development statement', () => {
  const samples = new URL('../samples/', import.meta.url)
  assert.deepEqual(readdirSync(samples), ['demo.csv'])
  const bytes = readFileSync(new URL('demo.csv', samples))
  assert.ok(seeds.includes(4211))
  const account = accountsFor(4211).find(account => account.name === 'account-16')
  assert.equal(account.split, 'dev')
  const events = generateHistory(account)
  const { csv } = renderAccount(account, events)
  assert.deepEqual(bytes, Buffer.from(csv, 'utf8'))
  assert.doesNotMatch(csv, /@|\d{8,}|true_category|is_anomaly|reason|original_amount_inr|underlying_payee/)

  const result = parseStatement(bytes)
  assert.equal(result.ok, true)
  assert.deepEqual(result.transactions.map(row => row.amount_paise), events.map(event => event.amount))
})
