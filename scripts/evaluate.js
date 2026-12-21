import { readFileSync } from 'node:fs'
import { parseStatement } from '../src/core/parse-statement.js'
import { categories, categorize, categorizeByKeyword, developmentDefault } from '../src/core/categorize.js'
import { detectAnomalies, detectorDefaults } from '../src/core/detect-anomalies.js'
import { accountsFor, seeds } from './accounts.js'
import { scoreCategories } from './category-metrics.js'
import { amountCutoffINR, amountOnly, scoreAnomalies } from './anomaly-metrics.js'
import { eligible, selectSetting, validationSettings } from './validation.js'

// Development exploration only. Do not select final settings from this sweep.
const multipliers = [...new Set([2, detectorDefaults.multiplier, 4])]
const developmentSettings = [
  ...multipliers.map(multiplier => ({ id: multiplier, multiplier })),
  { id: 'amount', cutoffINR: amountCutoffINR },
]

export function predictStatement(transactions, settings = developmentSettings) {
  const byId = new Map(transactions.map(({ transaction_id, description }) => [
    transaction_id, {
      transaction_id,
      rules: categorize(description),
      keywords: categorizeByKeyword(description),
      majority: { category: developmentDefault },
      anomalies: {},
    },
  ]))
  // Detection returns time order, which can differ from the CSV row order.
  for (const { id, minHistory, multiplier, cutoffINR } of settings) {
    if (cutoffINR !== undefined) {
      for (const { transaction_id, amount_paise } of transactions) {
        byId.get(transaction_id).anomalies[id] = amountOnly(amount_paise, cutoffINR)
      }
      continue
    }
    const decisions = detectAnomalies(transactions, { minHistory, multiplier })
    for (const { transaction_id, status, flagged } of decisions) {
      byId.get(transaction_id).anomalies[id] = { status, flagged }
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

function readSplit(seed, split) {
  if (split !== 'dev' && split !== 'validation') throw new Error('Unsupported split.')
  const settings = split === 'dev' ? developmentSettings : validationSettings
  const dir = new URL(`../data/${seed}/${split}/`, import.meta.url)
  const accounts = accountsFor(seed).filter(account => account.split === split)
  return accounts.flatMap(({ name }) => {
    const statement = parseStatement(readFileSync(new URL(`statements/${name}.csv`, dir)))
    if (!statement.ok) {
      const { row, field, message } = statement.errors[0]
      throw new Error(`Invalid ${split} CSV at row ${row}, ${field}. ${message}`)
    }
    const predictions = predictStatement(statement.transactions, settings)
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

function scoreSetting(rows, id) {
  return scoreAnomalies(rows.map(row => ({ injected: row.injected, ...row.anomalies[id] })))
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
      const scores = scoreSetting(rows, method)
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

function reportValidation(bySeed, all) {
  const candidates = validationSettings.map(setting => ({
    ...setting,
    perSeed: bySeed.map(([, rows]) => scoreSetting(rows, setting.id)),
    pooled: scoreSetting(all, setting.id),
  }))
  const median = selectSetting(candidates.filter(c => c.cutoffINR === undefined))
  const amount = selectSetting(candidates.filter(c => c.cutoffINR !== undefined))
  console.log('\nInsufficient history counts toward misses for injected payments. Amount only uses no history.')
  for (const [i, [group, rows]] of [...bySeed, ['All seeds', all]].entries()) {
    const pooled = i === bySeed.length
    console.log(`\n${group} | ${rows.length} payments | ${rows.filter(row => row.injected).length} injections`)
    const headers = ['Setting', 'Flags', 'True flags', 'False flags', 'Missed', 'Precision', 'Recall',
      'Insufficient', 'Missed (insuff.)']
    if (pooled) headers.push('Selection')
    table(headers, candidates.map(candidate => {
      const score = pooled ? candidate.pooled : candidate.perSeed[i]
      const baseline = candidate.cutoffINR !== undefined
      const values = [candidate.id, score.flags, score.trueFlags, score.falseFlags, score.missed,
        metric(score.precision), metric(score.recall), baseline ? 'n/a' : score.insufficient,
        baseline ? 'n/a' : score.missedWithInsufficientHistory]
      if (pooled) {
        const selected = candidate === median || candidate === amount
        values.push(selected ? 'selected' : eligible(candidate) ? 'eligible' : 'ineligible')
      }
      return values
    }))
  }
  console.log('Payee median selection:', median?.id ?? 'none eligible')
  console.log('Amount-only selection:', amount?.id ?? 'none eligible')
}

function checkDevelopmentMajority(all) {
  const counts = Map.groupBy(all, row => row.actual)
  const [majority] = categories.toSorted((a, b) =>
    (counts.get(b)?.length ?? 0) - (counts.get(a)?.length ?? 0))
  if (majority !== developmentDefault) {
    throw new Error('The categorizer fallback no longer matches the development majority.')
  }
  console.log(`Synthetic development data only | pooled majority ${majority} (${counts.get(majority).length}/${all.length})`)
}

function evaluate(split) {
  const bySeed = seeds.map(seed => [`Seed ${seed}`, readSplit(seed, split)])
  const all = bySeed.flatMap(([, rows]) => rows)
  if (split === 'dev') checkDevelopmentMajority(all)
  else console.log('Synthetic validation data only | fixed development majority ' + developmentDefault)
  console.log('Undefined indicates a zero denominator or an absent category for macro-F1.')
  for (const [group, rows] of [...bySeed, ['All seeds', all]]) {
    reportCategories(group + ' | Payee and keyword rules', rows, 'rules')
    reportCategories(group + ' | Always ' + developmentDefault, rows, 'majority')
    reportCategories(group + ' | Keyword only', rows, 'keywords')
    if (split === 'dev') reportAnomalies(group, rows)
  }
  if (split === 'validation') reportValidation(bySeed, all)
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.length !== 1 || !['dev', 'validation'].includes(args[0])) {
    console.error('Only dev and validation scoring are enabled. Run npm run evaluate -- dev or npm run evaluate -- validation.')
    process.exitCode = 1
  } else {
    evaluate(args[0])
  }
}
