import { cleanDescription, knownCategory, normalizePayee } from './payees.js'

export const categories = ['Food', 'Travel', 'Rent', 'Bills', 'Shopping', 'Other']
// Fixed from pooled development counts. The evaluator checks this for drift.
export const developmentDefault = 'Food'

const keywords = new Map([
  ['Food', ['cafe', 'kitchen', 'grocers', 'grocery']],
  ['Travel', ['cab', 'cabs', 'taxi', 'metro']],
  ['Rent', ['rent']],
  ['Bills', ['power', 'pwr', 'electricity', 'energy', 'fiber']],
  ['Shopping', ['store', 'goods']],
  ['Other', ['cinema', 'cine']],
])

function matchKeywords(name) {
  const words = new Set(name.split(' '))
  const clues = []
  for (const [category, terms] of keywords) {
    const term = terms.find(word => words.has(word))
    if (term) clues.push({ category, term })
  }
  if (clues.length === 1) {
    const { category, term } = clues[0]
    return { category, needsReview: false, reason: `Matched the word “${term}”.` }
  }

  const why = clues.length
    ? `Conflicting clues (${clues.map(clue => clue.term).join(', ')}).`
    : 'No recognized payee or category clue.'
  return {
    category: developmentDefault,
    needsReview: true,
    reason: `${why} Guessed the most common development category.`,
  }
}

export function categorize(description) {
  const payee = normalizePayee(description)
  const category = knownCategory(payee)
  if (category) {
    return { payee, category, needsReview: false, reason: `Matched known payee “${payee}”.` }
  }
  return { payee, ...matchKeywords(payee ?? '') }
}

// Use the same cleanup, keywords and fallback without resolving any aliases.
export function categorizeByKeyword(description) {
  return matchKeywords(cleanDescription(description))
}
