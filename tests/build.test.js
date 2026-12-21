import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import test from 'node:test'
import { build } from 'vite'
import pkg from '../package.json' with { type: 'json' }

test('the production site resolves assets under /spendlens/ and ships only the demo', async t => {
  // Keep this API build equivalent to the npm script, including the configured base.
  assert.equal(pkg.scripts.build, 'vite build')
  const outDir = mkdtempSync(join(tmpdir(), 'spendlens-build-'))
  t.after(() => rmSync(outDir, { recursive: true, force: true }))
  const { output } = await build({
    logLevel: 'silent',
    build: { outDir, emptyOutDir: false },
  })
  const html = readFileSync(join(outDir, 'index.html'), 'utf8')
  const assets = new Set()
  for (const [, url] of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)) {
    if (url.startsWith('#') || url.startsWith('data:')) continue
    assert.match(url, /^\/spendlens\/assets\//)
    const path = url.slice('/spendlens/'.length)
    assert.ok(output.some(item => item.fileName === path), 'Missing asset ' + url)
    assets.add(path.split('.').at(-1))
  }
  assert.ok(assets.has('js') && assets.has('css'), 'Missing script or stylesheet')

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
