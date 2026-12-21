export function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'icon')
  svg.setAttribute('aria-hidden', 'true')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#' + name)
  svg.append(use)
  return svg
}

export const get = id => document.getElementById(id)

export function paymentCount(count) {
  return count + (count === 1 ? ' payment' : ' payments')
}

export function noFlagsMessage(total, insufficient) {
  const checked = total - insufficient
  if (!checked) return 'No amounts were checked. There was too little payment history for each payee.'
  return `Checked ${checked} of ${paymentCount(total)}. No amounts were flagged.`
}

const dates = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
})

function localDate(row) {
  return dates.format(new Date(row.timestamp.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')))
}

export function dateLabel(row) {
  return localDate(row) + ' IST'
}

export function periodLabel(rows) {
  const start = localDate(rows.at(-1))
  const end = localDate(rows[0])
  const range = start === end ? start : start + ' – ' + end
  return range + ' · India Standard Time (IST)'
}

export function categoryLabel(category) {
  const label = element('span', 'category-label', category)
  label.prepend(element('span', 'dot ' + category))
  return label
}
