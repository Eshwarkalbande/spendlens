import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import test from 'node:test'
import { build } from 'vite'

test('the production site ships only the demo and no answer keys', async t => {
  const outDir = mkdtempSync(join(tmpdir(), 'spendlens-build-'))
  t.after(() => rmSync(outDir, { recursive: true, force: true }))
  const { output } = await build({
    base: '/spendlens/',
    logLevel: 'silent',
    build: { outDir, emptyOutDir: false },
  })
  for (const chunk of output.filter(item => item.type === 'chunk')) {
    for (const id of chunk.moduleIds) {
      assert.doesNotMatch(relative('.', id).replaceAll('\\', '/'), /^(data|scripts)\//)
    }
  }

  // Include static files copied outside Vite's module graph.
  const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
  const ids = []
  for (const file of files.filter(entry => entry.isFile())) {
    assert.doesNotMatch(file.name, /\.(csv|json)$/i)
    const text = readFileSync(join(file.parentPath, file.name), 'utf8')
    assert.ok(!/true_category|is_anomaly|original_amount_inr|underlying_payee/.test(text), file.name)
    ids.push(...(text.match(/tx_[a-z]{8}/g) ?? []))
  }
  const demo = readFileSync(new URL('../samples/demo.csv', import.meta.url), 'utf8')
  const expected = demo.trimEnd().split('\n').slice(1).map(line => line.split(',')[0])
  assert.deepEqual(ids.sort(), expected.sort())
})
