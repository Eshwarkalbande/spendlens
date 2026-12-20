import { readFileSync } from 'node:fs'
import { parseStatement } from '../src/core/parse-statement.js'
import { categories, categorize, categorizeByKeyword, developmentDefault } from '../src/core/categorize.js'
import { accountsFor, seeds } from './accounts.js'
import { scoreCategories } from './category-metrics.js'

// One call per statement. IDs can repeat across different files.
export function joinAnswers(predictions, answers) {
  const byId = new Map(answers.map(answer => [answer.transaction_id, answer.true_category]))
  if (byId.size !== answers.length) throw new Error('Duplicate answer ID.')
  const joined = predictions.map(prediction => {
    const id = prediction.transaction_id
    const actual = byId.get(id)
    if (!byId.delete(id)) throw new Error('Missing answer or repeated prediction ID.')
    if (!categories.includes(actual)) throw new Error('Unknown answer category.')
    return { ...prediction, actual }
  })
  if (byId.size) throw new Error('Unmatched answers.')
  return joined
}

function readDevelopment(seed) {
  const dir = new URL(`../data/${seed}/dev/`, import.meta.url)
  const accounts = accountsFor(seed).filter(account => account.split === 'dev')
  return accounts.flatMap(({ name }) => {
    const statement = parseStatement(readFileSync(new URL(`statements/${name}.csv`, dir)))
    if (!statement.ok) {
      const { row, field, message } = statement.errors[0]
      throw new Error(`Invalid development CSV at row ${row}, ${field}. ${message}`)
    }
    const predictions = statement.transactions.map(({ transaction_id, description }) => ({
      transaction_id,
      rules: categorize(description),
      keywords: categorizeByKeyword(description),
    }))
    const answers = JSON.parse(readFileSync(new URL(`keys/${name}.json`, dir), 'utf8'))
    return joinAnswers(predictions, answers)
  })
}

function metric(value) {
  return value === null ? 'undefined' : value.toFixed(4)
}

function table(headers, rows) {
  const lines = [headers, ...rows]
  const widths = headers.map((_, i) => Math.max(...lines.map(row => String(row[i]).length)))
  for (const line of lines) {
    console.log(line.map((value, i) => String(value).padStart(widths[i])).join('  '))
  }
}

function report(label, rows, method) {
  const scores = scoreCategories(rows.map(row => ({
    actual: row.actual,
    predicted: row[method].category,
    needsReview: row[method].needsReview,
  })))
  const { total, correct, accuracy, macroF1, guesses, correctGuesses, perCategory, matrix } = scores
  console.log(`\n${label} | ${correct}/${total} correct | accuracy ${metric(accuracy)} | macro-F1 ${metric(macroF1)}`)
  if (method !== 'majority') {
    console.log(`Needs review: ${guesses} of ${total} (${correctGuesses} correct, ${guesses - correctGuesses} wrong)`)
  }
  table(['Category', 'Actual', 'Predicted', 'TP', 'FP', 'FN', 'Precision', 'Recall', 'F1'],
    perCategory.map(row => [
      row.category, row.actual, row.predicted, row.tp, row.fp, row.fn,
      metric(row.precision), metric(row.recall), metric(row.f1),
    ]))
  console.log('Confusion matrix (actual rows, predicted columns)')
  table(['Actual', ...categories], categories.map(actual => [
    actual, ...categories.map(predicted => matrix[actual][predicted]),
  ]))
}

function evaluateDevelopment() {
  const bySeed = seeds.map(seed => [`Seed ${seed}`, readDevelopment(seed)])
  const all = bySeed.flatMap(([, rows]) => rows)
  const counts = Map.groupBy(all, row => row.actual)
  const [majority] = categories.toSorted((a, b) =>
    (counts.get(b)?.length ?? 0) - (counts.get(a)?.length ?? 0))
  if (majority !== developmentDefault) {
    throw new Error('The categorizer fallback no longer matches the development majority.')
  }
  for (const row of all) row.majority = { category: majority }

  console.log(`Synthetic development data only | pooled majority ${majority} (${counts.get(majority).length}/${all.length})`)
  console.log('Undefined indicates a zero denominator or an absent category for macro-F1.')
  for (const [group, rows] of [...bySeed, ['All seeds', all]]) {
    report(group + ' | Payee and keyword rules', rows, 'rules')
    report(group + ' | Always ' + majority, rows, 'majority')
    report(group + ' | Keyword only', rows, 'keywords')
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.length !== 1 || args[0] !== 'dev') {
    console.error('Only development scoring is enabled. Run npm run evaluate -- dev.')
    process.exitCode = 1
  } else {
    evaluateDevelopment()
  }
}
