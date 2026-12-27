import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const web = new URL('../web/', import.meta.url), read = (f) => fs.readFileSync(new URL(f, web), 'utf8')
test('the offline list is complete and has the right version', () => {
  const sw = read('sw.js'), list = eval(/const FILES = (\[.*?\])/s.exec(sw)[1]), { version } = JSON.parse(read('../package.json'))
  assert.ok(sw.includes(`'free-photo ${version}'`), 'raise VERSION in sw.js together with package.json')
  for (const f of list) assert.ok(fs.existsSync(new URL(f === './' ? 'index.html' : f, web)), f)
  for (const f of fs.readdirSync(web).filter((f) => /\.(mjs|css)$/.test(f))) assert.ok(list.includes(f), f + ' is missing in the list')
})
test('the app talks to no other site', () => {
  for (const f of ['index.html', 'style.css', ...fs.readdirSync(web).filter((f) => f.endsWith('.mjs'))]) assert.ok(!/https?:\/\/(?!www\.w3\.org|alithm\.dev\/)/.test(read(f)), f)
  assert.match(read('index.html'), /connect-src 'self'/)
})
test('every icon in the manifest is there', () => { for (const i of JSON.parse(read('app.webmanifest')).icons) assert.ok(fs.existsSync(new URL(i.src, web)), i.src) })
test('the sizes the loading bar counts with are right', async () => {
  const { MODEL } = await import('../web/model.mjs'), engine = /ENGINE = \{ file: '(.*?)', bytes: (\d+)/.exec(read('cut.mjs'))
  assert.equal(fs.statSync(new URL(MODEL.file, web)).size, MODEL.bytes); assert.equal(fs.statSync(new URL(engine[1], web)).size, +engine[2])
})
