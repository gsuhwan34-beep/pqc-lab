import assert from 'node:assert/strict'
import test from 'node:test'
import { TOOLS } from './logic.js'

test('the public catalog preserves the eight destinations and identifies the deferred review', () => {
  const root = 'https://gsuhwan34-beep.github.io/pqc-lab/'
  const paths = [
    '', 'stamp-swap/', 'pqc-map/', 'tee-pqc-review/',
    'tool-5/diag-radar/', 'tool-5/pqc-scout/', 'tool-5/tsa-lab/', 'hndl/',
  ]
  assert.deepEqual(TOOLS.map(tool => tool.href), paths.map(path => root + path))
  for (const [index, tool] of TOOLS.entries()) {
    assert.equal(tool.id, index + 1)
    assert.equal(tool.status, tool.id === 4 ? 'memo' : 'live')
    assert.match(tool.category, /[가-힣]/)
    assert.ok(tool.title.trim() && tool.description.trim())
  }
  assert.match(TOOLS[3].description, /보류/)
})

test('only a file URL switches the eighth item to the sibling calculator', async t => {
  t.after(() => { delete globalThis.location })
  globalThis.location = new URL('file:///PQC-Lab/portal/index.html')
  const { TOOLS: offline } = await import('./logic.js?file')
  assert.deepEqual(offline.slice(0, 7), TOOLS.slice(0, 7))
  assert.equal(offline[7].href, '../hndl/index.html')
  assert.equal(new URL(offline[7].href, location).href, 'file:///PQC-Lab/hndl/index.html')
  globalThis.location = new URL('http://localhost:8080/portal/')
  const { TOOLS: served } = await import('./logic.js?http')
  assert.deepEqual(served, TOOLS)
})
