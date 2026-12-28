import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { colorsOf } from '../web/color.mjs'
const bytes = (...p) => Uint8Array.from(p.flatMap((x) => (typeof x === 'string' ? [...x].map((c) => c.charCodeAt(0)) : x)))
const box = (kind, ...p) => { const b = bytes(...p), n = b.length + 12; return bytes([0, 0, n >> 8, n & 255], 'colr', kind, [...b]) }
const wide = [...'Display P3'].flatMap((c) => [0, c.charCodeAt(0)]), head = bytes([0, 0, 0, 16], 'ftypheic', [0, 0, 0, 0])
test('the colors of an iPhone photo are recognized', () => {
  assert.equal(colorsOf(bytes([...head], [...box('prof', 'descDisplay P3')])), 'display-p3')
  assert.equal(colorsOf(bytes([...head], [...box('prof', 'desc', wide)])), 'display-p3')
  assert.equal(colorsOf(bytes([...head], [...box('nclx', [0, 12, 0, 13, 0, 6, 128])])), 'display-p3')
  assert.equal(colorsOf(bytes([...head], [...box('nclx', [0, 1, 0, 13, 0, 6, 128])])), 'srgb')
  assert.equal(colorsOf(bytes([...head], [...box('prof', 'descsRGB IEC61966-2.1')], 'Display P3 is only a word here')), 'srgb')
})
test('odd bytes are plain color, never an error', () => {
  for (const b of [bytes(), bytes('colr'), bytes([255, 255, 255, 255], 'colrprof'), bytes([0, 0, 0, 0], 'colrnclx'), bytes([0, 0, 0, 0], 'colrnclx', [0])]) assert.equal(colorsOf(b), 'srgb')
})
test('the reader says the colors, and every place that draws uses them', () => {
  const read = (f) => fs.readFileSync(new URL('../web/' + f, import.meta.url), 'utf8')
  assert.match(read('heic.mjs'), /colorsOf\(bytes\)/); assert.match(read('look.mjs'), /new ImageData\(got\.pixels, got\.w, got\.h, \{ colorSpace: got\.colors \}\)/); assert.match(read('sw.js'), /'color\.mjs'/)
})
