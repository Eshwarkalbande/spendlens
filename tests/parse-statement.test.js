import assert from 'node:assert/strict'
import test from 'node:test'
import { parseStatement } from '../src/core/parse-statement.js'

const fields = ['transaction_id', 'timestamp', 'description', 'channel', 'amount_inr']
const header = fields.join(',')
const payment = ['tx_a', '2024-02-29T12:34:56+05:30', 'Mint Kite Cafe', 'UPI', '1.15']
const valid = payment.join(',')

function withField(field, value) {
  return header + '\n' + payment.with(fields.indexOf(field), value).join(',')
}

function invalid(input, row, field) {
  const result = parseStatement(input)
  assert.deepEqual(Object.keys(result).sort(), ['errors', 'ok'])
  assert.equal(result.ok, false)
  const error = result.errors.find(error => error.row === row && error.field === field)
  assert.ok(error?.message.trim(), JSON.stringify(result.errors))
  return error
}

test('parse UTF-8 bytes, BOM, reordered columns, quoted commas and escaped quotes', () => {
  const text = '\uFEFFdescription,transaction_id,timestamp,channel,amount_inr\r\n' +
    '"Mint ""Kite"", Café",0001,2024-02-29T12:34:56+05:30,UPI,1.15\r\n' +
    'Glowgrid,tx_b,2026-05-01T20:30:59.125Z,CARD,0.01\r\n' +
    'Blue Arch,tx_c,2026-04-30T21:50:00-04:00,NEFT,23500.00'
  const result = parseStatement(new TextEncoder().encode(text))
  assert.deepEqual(result, parseStatement(text))
  assert.equal(result.ok, true)
  assert.deepEqual(result.transactions[0], {
    transaction_id: '0001', timestamp: payment[1], description: 'Mint "Kite", Café',
    channel: 'UPI', amount_paise: 115,
  })
  assert.deepEqual(result.transactions.map(row => row.amount_paise), [115, 1, 2350000])
})

test('ignore trailing blank lines but reject empty records between payments', () => {
  const text = header + '\n' + valid
  assert.equal(parseStatement(text + '\n\n  \n\n').transactions.length, 1)
  invalid(text + '\n\n' + valid.replace('tx_a', 'tx_b'), 3, 'transaction_id')
  invalid(text + '\n,,,,\n', 3, 'amount_inr')
  invalid(text + '\n""\n', 3, 'transaction_id')
  invalid(text + ' \n\n', 2, 'amount_inr')
})

test('require the header, every column exactly once, and at least one payment', () => {
  invalid('', 1, 'transaction_id')
  invalid(valid, 1, 'timestamp')
  invalid(header + '\n', 2, 'transaction_id')
  for (const field of fields) {
    invalid(fields.filter(name => name !== field).join(',') + '\n' + valid, 1, field)
  }
  invalid(header + ',channel\n' + valid, 1, 'channel')
  invalid(header + ',is_anomaly\n' + valid + ',false', 1, 'column 6')
})

test('reject empty and whitespace-only values in every field, short rows and extra cells', () => {
  for (const field of fields) {
    for (const value of ['', '   ', '""']) invalid(withField(field, value), 2, field)
  }
  invalid(header + '\n' + payment.slice(0, 4).join(','), 2, 'amount_inr')
  invalid(header + '\n' + valid + ',extra', 2, 'column 6')
})

test('reject duplicate IDs, name the first row and never return partial transactions', () => {
  const error = invalid([header, valid, valid].join('\n'), 3, 'transaction_id')
  assert.match(error.message, /row 2/)
})

test('report all bad fields by CSV record even after a multiline quoted description', () => {
  const text = withField('description', '"Mint,\nKite"') + '\ntx_b,bad,,cash,0.00\ntx_c,2026-05-01T10:00Z,Shop,UPI,-3.00'
  const { errors } = parseStatement(text)
  assert.deepEqual(errors.map(({ row, field }) => [row, field]), [
    [3, 'description'], [3, 'timestamp'], [3, 'channel'], [3, 'amount_inr'], [4, 'amount_inr'],
  ])
})

test('reject impossible calendar dates, clock times, missing and invalid offsets', () => {
  for (const value of [
    '2025-02-29T11:00:00Z', '2026-04-31T11:00:00+05:30', '2026-13-01T01:00:00Z',
    '2026-05-01T24:01:00Z', '2026-05-01T10:60:00Z', '2026-05-01T10:00:60Z',
    '2026-05-01', '2026-05-01T10:00:00', '2026-05-01T10:00:00+24:00',
    '2026-05-01T10:00:00+05:60', 'yesterday',
  ]) invalid(withField('timestamp', value), 2, 'timestamp')
})

test('require an exact channel', () => {
  for (const value of ['upi', 'CASH', 'CARD ']) invalid(withField('channel', value), 2, 'channel')
})

test('convert only positive two-decimal rupees that fit in safe integer paise', () => {
  for (const value of [
    '0.00', '-0.01', '+1.00', '₹10.00', '"1,000.00"', '1,000.00',
    '10', '1.0', '1.234', '.50', '1e3', ' 1.00', '1.00 ', '90071992547409.92',
  ]) invalid(withField('amount_inr', value), 2, 'amount_inr')
  const result = parseStatement(withField('amount_inr', '90071992547409.91'))
  assert.equal(result.transactions[0].amount_paise, Number.MAX_SAFE_INTEGER)
})

test('reject unclosed, misplaced and unescaped quotes and locate the broken field', () => {
  for (const value of ['"Mint Kite', 'Mint"Kite', '"Mint" Kite"', '"Mint "Kite""']) {
    invalid(withField('description', value), 2, 'description')
  }
  invalid(withField('description', '"Mint, ""Kite"""') + '\ntx_b,2026-05-01T10:00Z,Cafe,CARD,"1.00', 3, 'amount_inr')
})

test('invalid UTF-8 bytes are diagnosed at the affected field', () => {
  const bytes = new TextEncoder().encode(header + '\n' + valid)
  bytes[bytes.indexOf('M'.charCodeAt(0))] = 0xff
  assert.match(invalid(bytes, 2, 'description').message, /UTF-8/)
})

test('a literal replacement character cannot hide a later invalid byte', () => {
  const text = withField('description', '"Caf\uFFFD,\nKiosk"') +
    '\ntx_b,2026-04-01T09:00Z,Shop,CARD,2.00'
  const bytes = new TextEncoder().encode(text)
  assert.equal(parseStatement(bytes).transactions[0].description, 'Caf\uFFFD,\nKiosk')
  bytes[bytes.lastIndexOf(0x43)] = 0xff // C in CARD
  const original = bytes.slice()
  assert.match(invalid(bytes.buffer, 3, 'channel').message, /UTF-8/)
  const padded = Uint8Array.of(0xff, ...bytes, 0xff)
  assert.match(invalid(padded.subarray(1, -1), 3, 'channel').message, /UTF-8/)
  assert.deepEqual(bytes, original)
})
