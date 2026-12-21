import assert from 'node:assert/strict'
import test from 'node:test'
import { categories } from '../src/core/categorize.js'
import { scoreCategories } from '../scripts/category-metrics.js'

test('score guesses, distinguish precision from recall and average F1 across all six categories', () => {
  const rows = categories.map(actual => ({ actual, predicted: actual }))
  rows.push({ actual: 'Travel', predicted: 'Food', needsReview: true })
  rows[0].needsReview = true
  const scores = scoreCategories(rows)
  assert.equal(scores.total, 7)
  assert.equal(scores.correct, 6)
  assert.equal(scores.accuracy, 6 / 7)
  assert.equal(scores.guesses, 2)
  assert.equal(scores.correctGuesses, 1)
  assert.equal(scores.matrix.Travel.Food, 1)
  assert.equal(scores.matrix.Food.Travel, 0)
  assert.deepEqual(scores.perCategory[0], {
    category: 'Food', actual: 1, predicted: 2, tp: 1, fp: 1, fn: 0,
    precision: 1 / 2, recall: 1, f1: 2 / 3,
  })
  assert.equal(scores.perCategory[1].recall, 1 / 2)
  assert.ok(Math.abs(scores.macroF1 - (4 + 2 / 3 + 2 / 3) / 6) < 1e-12)
})

test('never predicted classes have undefined precision and zero F1 when present', () => {
  const scores = scoreCategories(categories.map(actual => ({ actual, predicted: 'Food' })))
  assert.equal(scores.perCategory[1].precision, null)
  assert.equal(scores.perCategory[1].recall, 0)
  assert.equal(scores.perCategory[1].f1, 0)
  assert.equal(scores.macroF1, (2 / 7) / 6)
})

test('withhold macro-F1 if any class is missing and reject non-category labels', () => {
  const scores = scoreCategories([{ actual: 'Food', predicted: 'Food' }])
  assert.equal(scores.perCategory[1].recall, null)
  assert.equal(scores.perCategory[1].f1, null)
  assert.equal(scores.macroF1, null)
  assert.equal(scoreCategories([]).accuracy, null)
  assert.throws(() => scoreCategories([{ actual: 'Food', predicted: 'Guessed category' }]), /Unknown category/)
})
