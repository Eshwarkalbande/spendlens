import assert from 'node:assert/strict'
import test from 'node:test'
import { accountsFor } from '../scripts/accounts.js'
import { fixtureSeeds as seeds } from './fixture-seeds.js'
import { generateHistory, ordinaryHistory } from '../scripts/history.js'

const accounts = seeds.flatMap(accountsFor)

test('injections only raise amounts after two earlier payments to the same payee', () => {
  for (const account of accounts) {
    const ordinary = ordinaryHistory(account)
    const history = generateHistory(account)
    assert.equal(history.length, ordinary.length)
    assert.ok(history.some(row => row.injected))
    assert.ok(history.some(row => row.reason === 'planned appliance purchase' && !row.injected))

    for (const [index, row] of history.entries()) {
      const planned = ordinary[index]
      assert.equal(row.original, planned.amount)
      assert.equal(row.payee, planned.payee)
      assert.equal(row.timestamp, planned.timestamp)
      assert.equal(row.channel, planned.channel)
      if (row.injected) {
        const prior = history.filter(other =>
          other.payee === row.payee && other.timestamp < row.timestamp)
        assert.ok(prior.length >= 2)
        assert.ok(row.amount > row.original)
      } else {
        assert.equal(row.amount, row.original)
      }
    }
  }
})

test('reserved payees, their aliases and paired surcharges stay in test', () => {
  const unseen = new Set(['Dusk Fig Bakery', 'Ember Gull Rides'])
  const heldOutAliases = new Set()
  const knownAliases = new Set()
  for (const account of accounts) {
    const history = generateHistory(account)
    const paired = history.filter(row => row.reason === 'paired surcharge')
    const isTest = account.split === 'test'
    assert.equal(paired.length, isTest ? 2 : 0)
    if (isTest) assert.equal(paired[0].payee, paired[1].payee)
    assert.equal(history.some(row => unseen.has(row.payee.name)), isTest)
    for (const payee of new Set(history.map(row => row.payee))) {
      const aliases = unseen.has(payee.name) ? heldOutAliases : knownAliases
      for (const alias of payee.aliases) aliases.add(alias.toLowerCase())
    }
  }
  assert.equal(knownAliases.intersection(heldOutAliases).size, 0)
})
