import assert from 'node:assert/strict'
import { seeds } from '../scripts/accounts.js'

// Exercise every generator branch without recreating any study account.
export const fixtureSeeds = [101, 202, 303]
assert.ok(fixtureSeeds.every(seed => !seeds.includes(seed)))
