import { readFileSync } from 'node:fs'
import { parseStatement } from '../src/core/parse-statement.js'
import { categories, categorize, categorizeByKeyword, developmentDefault } from '../src/core/categorize.js'
import { detectAnomalies, detectorDefaults } from '../src/core/detect-anomalies.js'
import { accountsFor, seeds } from './accounts.js'
import { scoreCategories } from './category-metrics.js'
import { amountCutoffINR, amountOnly, scoreAnomalies } from './anomaly-metrics.js'

// Development exploration only. Do not select final settings from this sweep.
const multipliers = [...new Set([2, detectorDefaults.multiplier, 4])]

export function predictStatement(transactions) {
  const byId = new Map(transactions.map(({ transaction_id, description, amount_paise }) => [
    transaction_id, {
      transaction_id,
      rules: categorize(description),
      keywords: categorizeByKeyword(description),
      anomalies: { amount: amountOnly(amount_paise) },
    },
  ]))
  // Detection returns time order, which can differ from the CSV row order.
  for (const multiplier of multipliers) {
    const decisions = detectAnomalies(transactions, { multiplier })
    for (const { transaction_id, status, flagged } of decisions) {
      byId.get(transaction_id).anomalies[multiplier] = { status, flagged }
    }
  }
  return [...byId.values()]
}

// One call per statement. IDs can repeat across different files.
export function joinAnswers(predictions, answers) {
  const byId = new Map(answers.map(answer => [answer.transaction_id, answer]))
  if (byId.size !== answers.length) throw new Error('Duplicate answer ID.')
  const joined = predictions.map(prediction => {
    const id = prediction.transaction_id
    const answer = byId.get(id)
    if (!byId.delete(id)) throw new Error('Missing answer or repeated prediction ID.')
    const { true_category: actual, is_anomaly: injected } = answer
    if (!categories.includes(actual)) throw new Error('Unknown answer category.')
    if (typeof injected !== 'boolean') throw new Error('Invalid anomaly label.')
    return { ...prediction, actual, injected }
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
    const predictions = predictStatement(statement.transactions)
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

function reportCategories(label, rows, method) {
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

function reportAnomalies(group, rows) {
  const { minHistory, multiplier } = detectorDefaults
  console.log(`\n${group} | Anomaly exploration only | ${rows.length} payments`)
  console.log(`Placeholder settings use ${minHistory} earlier payments, ${multiplier}× median and an amount-only cutoff of ₹${amountCutoffINR}.`)
  console.log('Misses with insufficient history count toward all misses. The amount baseline uses no history.')
  const methods = [...multipliers, 'amount']
  table(['Method', 'Injected', 'Flags', 'True flags', 'False flags', 'Missed', 'Insufficient', 'Share', 'Missed (insuff.)', 'Precision', 'Recall'],
    methods.map(method => {
      const baseline = method === 'amount'
      const scores = scoreAnomalies(rows.map(row => ({ injected: row.injected, ...row.anomalies[method] })))
      return [
        baseline ? 'Amount only' : method + '× median',
        scores.injections, scores.flags, scores.trueFlags, scores.falseFlags, scores.missed,
        baseline ? 'n/a' : scores.insufficient,
        baseline ? 'n/a' : metric(scores.insufficientShare),
        baseline ? 'n/a' : scores.missedWithInsufficientHistory,
        metric(scores.precision), metric(scores.recall),
      ]
    }))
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
    reportCategories(group + ' | Payee and keyword rules', rows, 'rules')
    reportCategories(group + ' | Always ' + majority, rows, 'majority')
    reportCategories(group + ' | Keyword only', rows, 'keywords')
    reportAnomalies(group, rows)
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
