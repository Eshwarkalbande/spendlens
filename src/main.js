import demo from '../samples/demo.csv?raw'
import { analyzeStatement, formatINR } from './core/statement.js'
import { errorPreview, readCsv } from './import.js'
import { createLedger } from './transactions.js'
import { categoryLabel, dateLabel, element, get, icon, paymentCount } from './view.js'

let statement
let revision = 0
const ledger = createLedger(() => statement?.rows ?? [])

function renderBreakdown({ breakdown, total }) {
  const amount = formatINR(total)
  get('total').textContent = amount
  get('total').classList.toggle('long', amount.length > 13)
  let offset = 0
  for (const { category, amount, guessed, count } of breakdown) {
    if (amount) {
      // Only the chart uses approximate proportions. Labels use exact paise.
      const share = 100 * Number(amount) / Number(total)
      const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      const gap = amount === total ? 0 : Math.min(0.42, share / 3)
      for (const [name, value] of Object.entries({
        cx: 50, cy: 50, r: 43, pathLength: 100, class: category,
        'stroke-dasharray': (share - gap) + ' 100', 'stroke-dashoffset': -offset,
      })) arc.setAttribute(name, value)
      get('ring').append(arc)
      offset += share
    }
    const button = element('button', 'category-row')
    button.dataset.category = category
    button.disabled = !count
    button.setAttribute('aria-controls', 'transactions')
    button.setAttribute('aria-label', `${category}, ${formatINR(amount)} total, ${formatINR(guessed)} needs review, ${paymentCount(count)}`)
    button.append(categoryLabel(category), element('strong', '', formatINR(amount)),
      element('span', guessed ? 'uncertain' : 'zero', formatINR(guessed)), icon('right'))
    button.addEventListener('click', () => ledger.show(button.getAttribute('aria-pressed') === 'true' ? '' : category))
    get('categories').append(button)
  }
}

function renderReview({ flags, insufficient }) {
  get('flag-count').textContent = flags.length
  if (!flags.length) get('flags').append(element('p', 'empty', 'No payments exceeded the review threshold.'))
  for (const row of flags) {
    const entry = element('article', 'flag-entry')
    const name = row.payee.replace(/\b[a-z]/g, letter => letter.toUpperCase())
    const title = element('h3', '', name)
    title.append(element('span', '', formatINR(row.amount_paise)))
    entry.append(title, element('div', 'meta', dateLabel(row) + ' · ' + row.channel),
      element('p', '', row.explanation))
    get('flags').append(entry)
  }
  const short = get('short')
  short.disabled = !insufficient
  short.append(icon('clock'), element('span', '', paymentCount(insufficient) + ' with insufficient history'))
  if (insufficient) short.append(icon('right'))
}

function clearStatement() {
  revision++
  statement = undefined
  get('file').value = ''
  get('results').hidden = get('errors').hidden = true
  get('guess-note').hidePopover?.()
  ledger.clear()
  for (const id of ['errors', 'announcement', 'source', 'period', 'ring', 'total',
    'categories', 'flag-count', 'flags', 'short']) get(id).replaceChildren()
}

function display(input, source) {
  const result = analyzeStatement(input)
  get('source').textContent = source
  if (!result.ok) {
    const { issues, summary } = errorPreview(result.errors)
    const list = element('ul')
    for (const { row, field, message } of issues) {
      const issue = element('li')
      issue.append(element('strong', '', `Row ${row} · ${field}`), ' — ' + message)
      list.append(issue)
    }
    get('errors').replaceChildren(element('h2', '', 'Check your CSV and open it again'))
    if (summary) get('errors').append(element('p', '', summary))
    get('errors').append(list)
    get('errors').hidden = false
    return
  }

  statement = result
  const rows = result.rows
  const start = dateLabel(rows.at(-1))
  const end = dateLabel(rows[0])
  const period = start === end ? start : start + ' – ' + end
  get('period').append(icon('calendar'), period, element('span', '', paymentCount(rows.length)))
  renderBreakdown(result)
  renderReview(result)
  ledger.render()
  get('results').hidden = false
  const flags = get('flags')
  flags.tabIndex = flags.scrollHeight > flags.clientHeight ? 0 : -1
  get('announcement').textContent = source + ' loaded. ' + paymentCount(rows.length) + '.'
}

function loadDemo() {
  clearStatement()
  display(demo, 'Demo statement')
}

get('short').addEventListener('click', () => ledger.show('', 'insufficient history'))
get('restore').addEventListener('click', loadDemo)
get('file').addEventListener('change', async event => {
  const file = event.target.files[0]
  if (!file) return
  clearStatement()
  const current = revision
  get('source').textContent = 'Reading CSV…'
  try {
    const { bytes, error } = await readCsv(file)
    if (current !== revision) return
    if (error) {
      get('source').textContent = 'Local statement'
      get('errors').textContent = error
      get('errors').hidden = false
      return
    }
    display(bytes, 'Local statement')
  } catch {
    if (current !== revision) return
    clearStatement()
    get('errors').textContent = 'Could not read this file. Try another synthetic CSV or reset to the demo.'
    get('errors').hidden = false
  }
})

window.addEventListener('pagehide', clearStatement)
window.addEventListener('pageshow', event => {
  if (event.persisted) loadDemo()
})
loadDemo()
