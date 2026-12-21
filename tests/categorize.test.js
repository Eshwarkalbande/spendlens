import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizePayee } from '../src/core/payees.js'
import { categorize, categorizeByKeyword, categories } from '../src/core/categorize.js'

test('case, punctuation, channel prefixes, marked references and known typos normalize alike', () => {
  for (const description of [
    'GLOWGRID PWR', 'UPI/Glowgrid Power', 'CARD  -  Glowgrd Electricity  #WZKUS',
    'NEFT/Glowgrid.PWR, Ref 12345', '  glowgrid   power #9876 ', 'Glowgrid-Power, Ref JZSXY',
  ]) {
    assert.equal(normalizePayee(description), 'glowgrid power')
    const result = categorize(description)
    assert.equal(result.category, 'Bills')
    assert.equal(result.needsReview, false)
    assert.match(result.reason, /glowgrid power/)
  }
})

test('channel words in merchant names survive unless explicitly separated as prefixes', () => {
  for (const word of ['Card', 'UPI', 'NEFT']) {
    const merchant = word.toLowerCase() + ' palace'
    assert.equal(normalizePayee(word + ' Palace'), merchant)
    assert.equal(normalizePayee(word + '-Palace'), merchant)
    assert.equal(normalizePayee(word + '/Palace'), 'palace')
    assert.equal(normalizePayee(word + ': Palace'), 'palace')
    assert.equal(normalizePayee(word + '  -  Palace  #ABC'), 'palace')
    assert.equal(normalizePayee(word), null)
    assert.equal(normalizePayee(word + ' #ABC'), null)
  }
})

test('similar merchants stay distinct across and within categories', () => {
  const expected = [
    ['Mint Kte Cafe', 'Food'], ['MintKite Cab', 'Travel'], ['Blu Arch Rent', 'Rent'],
    ['Blu Arch Store', 'Shopping'], ['Coppr Plum', 'Food'], ['Cloud Pip Cine', 'Other'],
  ]
  const names = new Set()
  for (const [description, category] of expected) {
    const result = categorize(description)
    names.add(result.payee)
    assert.equal(result.category, category)
    assert.equal(result.needsReview, false)
  }
  assert.equal(names.size, expected.length)
  assert.notEqual(normalizePayee('Shop 42'), normalizePayee('Shop 43'))
  assert.notEqual(normalizePayee('Mint Kite Cafe'), normalizePayee('Mint Kite Cafes'))
  assert.equal(normalizePayee('Cardinal Kitchen'), 'cardinal kitchen')
})

test('shared stems, missing hints and conflicting clues give a reviewable six-category guess', () => {
  assert.deepEqual(categories, ['Food', 'Travel', 'Rent', 'Bills', 'Shopping', 'Other'])
  for (const description of ['Mint Kite', 'Blue Arch', 'UPI/Unknown', 'CARD/#123', 'Rent Cafe', 'Current']) {
    const result = categorize(description)
    assert.equal(result.category, 'Food')
    assert.equal(result.needsReview, true)
    assert.match(result.reason, /Guessed/)
  }
  assert.equal(normalizePayee('CARD/#123'), null)
  assert.equal(normalizePayee('  '), null)
  assert.match(categorize('Rent Cafe').reason, /cafe, rent/)
})

test('whole-word matches explain the clue and allow several clues for one category', () => {
  for (const [description, category, clue] of [
    ['Moon Cafe Kitchen', 'Food', 'cafe'], ['North.Metro', 'Travel', 'metro'],
    ['Oak Rent', 'Rent', 'rent'], ['Park Electricity', 'Bills', 'electricity'],
    ['Reed Store', 'Shopping', 'store'], ['Star Cinema', 'Other', 'cinema'],
  ]) {
    const result = categorize(description)
    assert.equal(result.category, category)
    assert.equal(result.needsReview, false)
    assert.ok(result.reason.includes(clue))
  }
  assert.equal(categorize('Rental Metropolis').needsReview, true)
})

test('keyword baseline cannot recover a category from a known alias or reference', () => {
  assert.equal(categorize('UPI/Orbt Finch').category, 'Travel')
  const guess = categorizeByKeyword('UPI/Orbt Finch, Ref POWER')
  assert.equal(guess.category, 'Food')
  assert.equal(guess.needsReview, true)
  assert.equal(categorizeByKeyword('Orbit Finch Metro').category, 'Travel')
})
