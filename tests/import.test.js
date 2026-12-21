import assert from 'node:assert/strict'
import test from 'node:test'
import { errorPreview, readCsv } from '../src/import.js'

test('the picker accepts 1 MiB and rejects larger files before reading them', async () => {
  const limit = 1024 * 1024
  const file = new File([new Uint8Array(limit)], 'synthetic.csv')
  assert.equal((await readCsv(file)).bytes.byteLength, limit)
  const tooLarge = {
    size: limit + 1,
    arrayBuffer: () => assert.fail('Oversized file was read'),
  }
  const result = await readCsv(tooLarge)
  assert.match(result.error, /1 MiB/)
  assert.equal(result.bytes, undefined)
})

test('the error list preserves row and field order and reports truncation only when needed', () => {
  const errors = Array.from({ length: 25000 }, (_, i) => ({ row: i + 2, field: 'amount_inr' }))
  const first = errors.slice(0, 50)
  assert.deepEqual(errorPreview(first), { issues: first, summary: '' })
  const { issues, summary } = errorPreview(errors)
  assert.deepEqual(issues, first)
  assert.match(summary, /first 50 of 25000 errors/)
})
