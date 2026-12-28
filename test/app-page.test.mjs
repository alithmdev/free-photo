import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
// The build of the installers stops when a web address is left in the page. This says so before a release.
test('the page of the installed app has no web address', async () => {
  await import('../desktop/prepare.mjs')
  assert.doesNotMatch(fs.readFileSync(new URL('../desktop/web/index.html', import.meta.url), 'utf8'), /https?:|id="get"/)
})
test('nor have the pages in other languages', async () => {
  await import('../desktop/prepare.mjs')
  assert.doesNotMatch(fs.readFileSync(new URL('../desktop/web/es/index.html', import.meta.url), 'utf8'), /https?:|id="get"/)
})
