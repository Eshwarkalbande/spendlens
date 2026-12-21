import { categories } from './core/categorize.js'
import { filterRows, formatINR } from './core/statement.js'
import { categoryLabel, dateLabel, element, get, icon, paymentCount } from './view.js'

const size = 10
const category = get('category')
const status = get('status')
const search = get('query')
for (const name of categories) category.add(new Option(name, name))

function appendPayment(row, index) {
  const tr = element('tr', 'payment')
  const toggle = element('button', 'description', row.description)
  const detail = element('tr', 'detail')
  detail.id = 'details-' + index
  detail.hidden = true
  toggle.prepend(icon('right'))
  toggle.setAttribute('aria-expanded', 'false')
  toggle.setAttribute('aria-controls', detail.id)
  toggle.addEventListener('click', () => {
    detail.hidden = !detail.hidden
    toggle.setAttribute('aria-expanded', String(!detail.hidden))
  })

  const description = element('td', 'merchant')
  description.append(toggle)
  const categoryCell = element('td', 'type')
  categoryCell.append(categoryLabel(row.category))
  if (row.needsReview) categoryCell.append(element('span', 'guess', 'Guessed category'))

  const check = element('td', 'check')
  const label = element('span', row.flagged ? 'flagged' : 'ordinary',
    row.flagged ? 'Flagged amount' : row.status[0].toUpperCase() + row.status.slice(1))
  label.prepend(icon(row.flagged ? 'flag' : row.status === 'insufficient history' ? 'clock' : 'check'))
  check.append(label)
  tr.append(element('td', 'date', dateLabel(row)), description,
    element('td', 'channel', row.channel), categoryCell, check,
    element('td', 'amount', formatINR(row.amount_paise)))

  const details = element('td')
  details.colSpan = 6
  details.append(element('p', '', row.reason))
  if (row.explanation) details.append(element('p', '', row.explanation))
  if (row.status === 'insufficient history') {
    details.append(element('p', '', 'Too few earlier payments to this payee for an amount check.'))
  }
  details.append(element('p', 'meta', 'Original timestamp ' + row.timestamp + ' · ' + row.transaction_id))
  detail.append(details)
  get('payments').append(tr, detail)
}

export function createLedger(getRows) {
  let page = 0
  function render() {
    const rows = filterRows(getRows(), {
      category: category.value, status: status.value, search: search.value,
    })
    const start = page * size
    const current = rows.slice(start, start + size)
    get('payments').replaceChildren()
    current.forEach(appendPayment)
    get('row-count').textContent = rows.length
    const summary = rows.length
      ? `${start + 1}–${start + current.length} of ${paymentCount(rows.length)}`
      : 'No payments match these filters.'
    get('range').textContent = summary
    get('matches').textContent = summary
    get('clear').hidden = !(category.value || status.value || search.value)
    get('prev').disabled = page === 0
    get('next').disabled = start + size >= rows.length
    for (const button of get('categories').children) {
      button.setAttribute('aria-pressed', String(button.dataset.category === category.value))
    }
  }

  function clear() {
    page = 0
    category.value = status.value = search.value = ''
    get('payments').replaceChildren()
    for (const id of ['range', 'matches', 'row-count']) get(id).textContent = ''
  }

  function show(selected = '', check = '') {
    clear()
    category.value = selected
    status.value = check
    render()
    get('transactions').focus({ preventScroll: true })
    get('transactions').scrollIntoView({ block: 'start' })
  }

  for (const input of [category, status, search]) {
    input.addEventListener('input', () => {
      page = 0
      render()
    })
  }
  get('clear').addEventListener('click', () => show())
  for (const [id, step] of [['prev', -1], ['next', 1]]) {
    get(id).addEventListener('click', () => {
      page += step
      render()
      get('transactions').focus({ preventScroll: true })
      get('transactions').scrollIntoView({ block: 'start' })
    })
  }
  return { clear, show, render }
}
