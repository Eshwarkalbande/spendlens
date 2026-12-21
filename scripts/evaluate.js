import { readFileSync } from 'node:fs'
import { parseStatement } from '../src/core/parse-statement.js'
import { categories, categorize, categorizeByKeyword, developmentDefault } from '../src/core/categorize.js'
import { detectAnomalies } from '../src/core/detect-anomalies.js'
import { amountCutoffINR, detectorDefaults } from '../src/core/settings.js'
import { accountsFor, seeds } from './accounts.js'
import { scoreCategories } from './category-metrics.js'
import { amountOnly, scoreAnomalies } from './anomaly-metrics.js'
import { eligible, selectSetting, validationSettings } from './validation.js'

const amountSetting = { id: 'amount', cutoffINR: amountCutoffINR }
const frozenSettings = [
  { id: 'median', ...detectorDefaults },
  amountSetting,
]

// Development exploration only. The final run has no candidate sweep.
const multipliers = [...new Set([2, detectorDefaults.multiplier, 4])]
const developmentSettings = [
  ...multipliers.map(multiplier => ({ id: multiplier, multiplier })),
  amountSetting,
]

export function predictStatement(transactions, settings = frozenSettings) {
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
    return { ...prediction, actual, injected, underlyingPayee: answer.underlying_payee }
  })
  if (byId.size) throw new Error('Unmatched answers.')
  return joined
}

function readSplit(seed, split, settings) {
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

function categoryScores(rows, method) {
  return scoreCategories(rows.map(row => ({
    actual: row.actual,
    predicted: row[method].category,
    needsReview: row[method].needsReview,
  })))
}

function reportCategories(label, rows, method) {
  const scores = categoryScores(rows, method)
  const { total, correct, accuracy, macroF1, guesses, correctGuesses, perCategory, matrix } = scores
  console.log(`\n${label} | ${correct}/${total} correct | accuracy ${metric(accuracy)} | macro-F1 ${metric(macroF1)}`)
  if (method !== 'majority') {
    console.log(`Category guesses: ${guesses} of ${total} (${correctGuesses} correct, ${guesses - correctGuesses} wrong)`)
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

function reportAnomalies(group, rows, settings) {
  const { minHistory, multiplier } = detectorDefaults
  console.log(`\n${group} | ${rows.length} payments`)
  console.log(`Frozen settings use ${minHistory} earlier payments, ${multiplier}× median and an amount-only cutoff of ₹${amountCutoffINR}.`)
  console.log('Misses with insufficient history count toward all misses. The amount baseline uses no history.')
  table(['Method', 'Injected', 'Flags', 'True flags', 'False flags', 'Missed', 'Insufficient', 'Share', 'Missed (insuff.)', 'Precision', 'Recall'],
    settings.map(setting => {
      const baseline = setting.id === 'amount'
      const scores = scoreSetting(rows, setting.id)
      return [
        baseline ? 'Amount only' : setting.multiplier + '× median',
        scores.injections, scores.flags, scores.trueFlags, scores.falseFlags, scores.missed,
        baseline ? 'n/a' : scores.insufficient,
        baseline ? 'n/a' : metric(scores.insufficientShare),
        baseline ? 'n/a' : scores.missedWithInsufficientHistory,
        metric(scores.precision), metric(scores.recall),
      ]
    }))
}

// Identity is available only after the per-file prediction/key join.
function payeeIdentity({ underlyingPayee }) {
  if (typeof underlyingPayee !== 'string' || !underlyingPayee.trim()) {
    throw new Error('Missing underlying payee in answer key.')
  }
  return underlyingPayee
}

function developmentPayees() {
  const payees = new Set()
  for (const seed of seeds) {
    for (const row of readSplit(seed, 'dev', frozenSettings)) payees.add(payeeIdentity(row))
  }
  return payees
}

export function familiarityScores(rows, familiar) {
  const groups = Map.groupBy(rows, row => familiar.has(payeeIdentity(row)) ? 'Familiar' : 'Unfamiliar')
  return ['Familiar', 'Unfamiliar'].flatMap(group => {
    const payments = groups.get(group) ?? []
    return ['rules', 'majority', 'keywords'].map(method => {
      const { total, correct, accuracy, macroF1 } = categoryScores(payments, method)
      return { group, method, total, correct, accuracy, macroF1 }
    })
  })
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

const settingsBySplit = new Map([
  ['dev', developmentSettings],
  ['validation', validationSettings],
  ['test', frozenSettings],
])

function evaluate(split) {
  const settings = settingsBySplit.get(split)
  const bySeed = seeds.map(seed => [`Seed ${seed}`, readSplit(seed, split, settings)])
  const all = bySeed.flatMap(([, rows]) => rows)
  const familiar = split === 'test' ? developmentPayees() : null
  if (split === 'dev') {
    checkDevelopmentMajority(all)
    console.log('Development multiplier sweep is exploratory only.')
  } else {
    console.log(`Synthetic ${split} data | fixed development majority ${developmentDefault}`)
  }
  if (familiar) {
    console.log('The owner overrode the detector choice after validation and before final scoring. See docs/06-freeze.md.')
    console.log('Familiar means the underlying payee appeared in pooled development keys.')
  }
  console.log('Undefined indicates a zero denominator or an absent category for macro-F1.')
  for (const [group, rows] of [...bySeed, ['All seeds', all]]) {
    reportCategories(group + ' | Payee and keyword rules', rows, 'rules')
    reportCategories(group + ' | Always ' + developmentDefault, rows, 'majority')
    reportCategories(group + ' | Keyword only', rows, 'keywords')
    if (familiar) {
      table(['Payee', 'Method', 'Payments', 'Correct', 'Accuracy', 'Macro-F1'],
        familiarityScores(rows, familiar).map(s => [
          s.group, s.method, s.total, s.correct, metric(s.accuracy), metric(s.macroF1),
        ]))
    }
    if (split !== 'validation') reportAnomalies(group, rows, settings)
  }
  if (split === 'validation') reportValidation(bySeed, all)
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.length !== 1 || !settingsBySplit.has(args[0])) {
    console.error('Choose exactly one split: dev, validation or test. No setting overrides are allowed.')
    process.exitCode = 1
  } else {
    evaluate(args[0])
  }
}
