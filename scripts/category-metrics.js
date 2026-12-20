import { categories } from '../src/core/categorize.js'

function ratio(numerator, denominator) {
  return denominator === 0 ? null : numerator / denominator
}

function counts() {
  return Object.fromEntries(categories.map(category => [category, 0]))
}

export function scoreCategories(rows) {
  // Rows are actual categories. Columns are predictions, including all guesses.
  const matrix = Object.fromEntries(categories.map(category => [category, counts()]))
  const support = counts()
  const predictions = counts()
  let correct = 0
  let guesses = 0
  let correctGuesses = 0
  for (const { actual, predicted, needsReview } of rows) {
    if (!categories.includes(actual) || !categories.includes(predicted)) {
      throw new Error('Unknown category in scoring input.')
    }
    matrix[actual][predicted]++
    support[actual]++
    predictions[predicted]++
    if (actual === predicted) correct++
    if (needsReview) {
      guesses++
      if (actual === predicted) correctGuesses++
    }
  }

  const perCategory = categories.map(category => {
    const tp = matrix[category][category]
    const actual = support[category]
    const predicted = predictions[category]
    return {
      category, actual, predicted, tp,
      fp: predicted - tp,
      fn: actual - tp,
      precision: ratio(tp, predicted),
      recall: ratio(tp, actual),
      // A present but never predicted category has zero F1.
      f1: ratio(2 * tp, actual + predicted),
    }
  })
  const macroF1 = perCategory.every(row => row.actual > 0)
    ? perCategory.reduce((sum, row) => sum + row.f1, 0) / categories.length
    : null

  return {
    total: rows.length, correct, guesses, correctGuesses,
    accuracy: ratio(correct, rows.length), macroF1, perCategory, matrix,
  }
}
