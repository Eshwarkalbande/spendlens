import assert from 'node:assert/strict'
import test from 'node:test'
import { accountsFor, seeds } from '../scripts/accounts.js'

test('each seed assigns 30/10/10 distinct accounts with independent seeds', () => {
  assert.equal(new Set(seeds).size, 3)
  const streams = new Set()
  for (const seed of seeds) {
    const accounts = accountsFor(seed)
    assert.equal(new Set(accounts.map(account => account.name)).size, 50)
    const counts = {}
    for (const { split, accountSeed } of accounts) {
      counts[split] = (counts[split] ?? 0) + 1
      streams.add(accountSeed)
    }
    assert.deepEqual(counts, { dev: 30, validation: 10, test: 10 })
  }
  assert.equal(streams.size, 150)
})
