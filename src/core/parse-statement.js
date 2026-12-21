import Papa from 'papaparse'

const fields = ['transaction_id', 'timestamp', 'description', 'channel', 'amount_inr']
const timestampPattern = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/

function validTimestamp(value) {
  const match = timestampPattern.exec(value)
  if (!match) return false

  // Check the local calendar date before applying the offset. Date.parse alone
  // can silently roll a date like February 30 into March.
  const midnight = new Date(match[1] + 'T00:00:00Z')
  return Number.isFinite(midnight.getTime()) && midnight.toISOString().startsWith(match[1])
}

function toPaise(value) {
  if (!/^\d+\.\d{2}$/.test(value)) return null
  const paise = Number(value.replace('.', ''))
  return Number.isSafeInteger(paise) && paise > 0 ? paise : null
}

function columnName(header, index) {
  return fields.includes(header[index]) ? header[index] : 'column ' + (index + 1)
}

// Papa reports a character index for broken quoted fields, but accepts bare
// quotes in unquoted text. Track cell boundaries to catch both and name the field.
function quoteError(text, { data, errors, meta }) {
  if (!text.includes('"')) return
  let cursor = 0
  for (const [r, cells] of data.entries()) {
    for (const [i, value] of cells.entries()) {
      const quoted = text[cursor] === '"'
      const length = quoted ? value.replaceAll('"', '""').length + 2 : value.length
      const end = cursor + length
      const separator = i === cells.length - 1 ? meta.linebreak : ','
      const bareQuote = !quoted && value.includes('"')
      const badClosingQuote = errors[0]?.index === cursor + 1
      const trailingText = end !== text.length && !text.startsWith(separator, end)
      if (bareQuote || badClosingQuote || trailingText) {
        return {
          row: r + 1,
          field: columnName(data[0], i),
          message: 'Check the surrounding double quotes and double any quotes inside the field.',
        }
      }
      cursor = end + separator.length
    }
  }
}

function headerErrors(header) {
  const errors = []
  for (const field of fields) {
    if (!header.includes(field)) errors.push({ row: 1, field, message: 'Missing required column.' })
  }
  for (const [i, field] of header.entries()) {
    if (!fields.includes(field)) {
      errors.push({ row: 1, field: columnName(header, i), message: 'Unexpected column name.' })
    } else if (header.indexOf(field) !== i) {
      errors.push({ row: 1, field, message: 'Duplicate column name.' })
    }
  }
  return errors
}

// Pass bytes for files so UTF-8 can be checked before any lossy decoding.
// Row numbers count CSV records, including the header as row 1.
export function parseStatement(input) {
  let text = input
  let invalidEncoding = false
  if (typeof input !== 'string') {
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(input)
    } catch {
      // In a diagnostic copy, mask literal U+FFFD sequences so only decoding
      // errors produce a replacement character. Leave CSV boundaries intact.
      invalidEncoding = true
      const bytes = new Uint8Array(input.buffer ?? input, input.byteOffset, input.byteLength).slice()
      for (let i = 0; i < bytes.length - 2; i++) {
        if (bytes[i] === 0xef && bytes[i + 1] === 0xbf && bytes[i + 2] === 0xbd) {
          bytes.fill(0x3f, i, i + 3)
        }
      }
      text = new TextDecoder().decode(bytes)
    }
  }
  // Remove blank lines before parsing so a quoted empty record still fails.
  // Keep spaces on the final field, since "1.00 " is not a valid amount.
  text = text.replace(/^\uFEFF/, '').replace(/[\r\n][ \t\r\n]*$/, '')

  // Read arrays so duplicate headers are reported instead of silently renamed.
  const parsed = Papa.parse(text, { delimiter: ',' })
  const [header = [], ...records] = parsed.data
  const syntax = quoteError(text, parsed)
  if (syntax) return { ok: false, errors: [syntax] }
  if (invalidEncoding) {
    const row = parsed.data.findIndex(cells => cells.some(value => value.includes('\uFFFD')))
    const index = parsed.data[row].findIndex(value => value.includes('\uFFFD'))
    const field = columnName(header, index)
    return { ok: false, errors: [{ row: row + 1, field, message: 'Save the file as UTF-8.' }] }
  }

  const errors = headerErrors(header)
  if (errors.length) return { ok: false, errors }

  if (!records.length) {
    errors.push({ row: 2, field: 'transaction_id', message: 'Include at least one payment.' })
  }

  const ids = new Map()
  const transactions = []
  for (const [index, cells] of records.entries()) {
    const row = index + 2
    const report = (field, message) => errors.push({ row, field, message })
    if (cells.length > header.length) {
      report(columnName(header, header.length), 'Unexpected extra field. Check for an unquoted comma.')
    }
    const values = Object.fromEntries(header.map((field, i) => [field, cells[i] ?? '']))
    for (const field of fields) {
      if (!values[field].trim()) report(field, 'A value is required.')
    }

    const { transaction_id, timestamp, description, channel, amount_inr } = values
    if (transaction_id.trim()) {
      if (ids.has(transaction_id)) {
        report('transaction_id', 'Duplicate ID first used on row ' + ids.get(transaction_id) + '.')
      } else {
        ids.set(transaction_id, row)
      }
    }
    if (timestamp.trim() && !validTimestamp(timestamp)) {
      report('timestamp', 'Use a valid ISO 8601 date and time with an explicit offset such as +05:30 or Z.')
    }
    if (channel.trim() && !['UPI', 'CARD', 'NEFT'].includes(channel)) {
      report('channel', 'Use UPI, CARD or NEFT.')
    }
    const amount_paise = toPaise(amount_inr)
    if (amount_inr.trim() && amount_paise === null) {
      report('amount_inr', 'Use a positive amount up to 90071992547409.91 with two decimals and no symbols or commas.')
    }
    if (!errors.length) transactions.push({ transaction_id, timestamp, description, channel, amount_paise })
  }
  return errors.length ? { ok: false, errors } : { ok: true, transactions }
}
