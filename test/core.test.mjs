import test from 'node:test'
import assert from 'node:assert/strict'
import * as c from '../web/core.mjs'
import { blur, cleanEdges, toAlpha } from '../web/mask.mjs'
const p = (o = {}) => ({ ...c.photo('a', 'IMG_1.HEIC', 4000, 3000), ...o }), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ' + b)
test('what stays of a photo', () => {
  assert.deepEqual(c.keep(p()), { x: 0, y: 0, w: 4000, h: 3000 })
  assert.deepEqual(c.keep(p({ shape: 'square' })), { x: 500, y: 0, w: 3000, h: 3000 })
  assert.deepEqual(c.keep(p({ shape: 'square', at: [0, 0.5] })), { x: 0, y: 0, w: 3000, h: 3000 })
  assert.deepEqual(c.keep(p({ shape: 'square', at: [9, 9], zoom: 2 })), { x: 2500, y: 1500, w: 1500, h: 1500 })
  const r = c.keep(p({ rot: 90, shape: 'print' })); near(r.h / r.w, 1.5); assert.ok(r.w <= 3000 && r.h <= 4000.001)
  for (const shape of Object.keys(c.SHAPES)) for (const rot of [0, 90]) for (const at of [[0, 0], [1, 1], [0.3, 0.8]]) { const q = p({ shape, rot, at, zoom: 1.7 }), b = c.keep(q), t = c.turned(q); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= t.w + 1e-6 && b.y + b.h <= t.h + 1e-6, shape) }
})
test('size: smaller, never larger', () => { assert.deepEqual(c.outSize(p(), 2000), { w: 2000, h: 1500 }); assert.deepEqual(c.outSize(p(), 9000), { w: 4000, h: 3000 }); assert.deepEqual(c.outSize(p({ rot: 90 }), 1000), { w: 750, h: 1000 }) })
test('light and color', () => {
  assert.equal(c.colors(p()), null)
  const up = c.colors(p({ light: 50 }))[1]; assert.ok(up[100] > 120 && up[0] === 0 && up[255] === 255)
  const warm = c.colors(p({ warmth: 100 })); assert.ok(warm[0][128] > warm[2][128])
  const con = c.colors(p({ contrast: 60 }))[1]; assert.ok(con[60] < 60 && con[200] > 200)
  for (const l of c.colors(p({ light: 40, contrast: -50, warmth: 30 }))) for (let i = 1; i < 256; i++) assert.ok(l[i] >= l[i - 1])
})
test('under a size', async () => {
  const make = (base) => async (q, s) => ({ size: Math.round(base * s * s * (0.2 + q ** 3)), q, s })
  let r = await c.under(5e6, 'jpg', make(4e6)); assert.deepEqual([r.q, r.s], [0.92, 1])
  r = await c.under(3e6, 'jpg', make(4e6)); assert.ok(r.size <= 3e6 && r.size > 2.6e6 && r.s === 1)
  for (const t of ['jpg', 'png']) { r = await c.under(2e5, t, make(9e6)); assert.ok(r.size <= 2e5 && r.size > 8e4, t + r.size) }
})
test('names are different and safe', () => assert.deepEqual(c.names([p(), p({ back: 'clear' }), p({ name: 'a/b?.png' }), p({ name: 'img_1.jpg' })], 'jpg'), ['IMG_1.jpg', 'IMG_1 2.png', 'a b.jpg', 'img_1 3.jpg']))
test('a slider is one step back', () => { const h = c.past(0); h.set(1, 'light'); h.set(2, 'light'); h.set(3, 'light'); h.set(4); assert.equal(h.undo(), 3); assert.equal(h.undo(), 0); assert.equal(h.redo(), 3) })
test('blur is a true mean', () => {
  const w = 7, h = 5, a = Float32Array.from({ length: 35 }, (_, i) => (i * 37) % 11), b = blur(a, w, h, 2)
  let s = 0, n = 0; for (let y = 0; y <= 3; y++) for (let x = 0; x <= 3; x++) { s += a[y * w + x]; n++ } near(b[1 * w + 1], s / n, 1e-4)
})
test('a red subject keeps red edges on a green background', () => {
  const w = 60, h = 20, d = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) { const a = Math.min(1, Math.max(0, ((i % w) - 25) / 10)); d.set([220 * a, 200 * (1 - a), 0, a * 255], i * 4) }
  const i = (10 * w + 30) * 4; assert.ok(d[i] < 120 && d[i + 1] > 90); cleanEdges(d, w, h, 12); assert.ok(d[i] > 190 && d[i + 1] < 40, [...d.slice(i, i + 4)].join())
})
test('faint haze goes away', () => { const a = toAlpha(Float32Array.from([0, 0.02, 0.5, 0.99, 1])); assert.deepEqual([a[0], a[1], a[3], a[4]], [0, 0, 255, 255]); assert.ok(a[2] > 110 && a[2] < 145) })
import { sharpen } from '../web/mask.mjs'
test('a blurry cut snaps to the edge in the photo', () => {
  const w = 80, h = 40, d = new Uint8ClampedArray(w * h * 4), a = new Uint8ClampedArray(w * h)
  for (let i = 0; i < w * h; i++) { const x = i % w; d.set(x < 40 ? [30, 60, 160, 255] : [230, 190, 60, 255], i * 4); a[i] = 255 * Math.min(1, Math.max(0, (x - 32) / 16)) }
  const o = sharpen(d, a, w, h, 8), at = (x) => o[20 * w + x]
  assert.ok(at(36) < 60 && at(43) > 195, at(36) + ' ' + at(43)); assert.equal(at(5), 0); assert.equal(at(75), 255)
})
test('a long screenshot stays readable, a huge picture gets smaller', () => {
  assert.deepEqual(c.keptSize(1080, 15000), { w: 1080, h: 15000 })
  const g = c.keptSize(16320, 12240); assert.ok(g.w * g.h <= 36e6 && g.w > 4000 && Math.abs(g.w / g.h - 4 / 3) < 0.01)
  assert.equal(c.keptSize(900, 30000).h, 16000); assert.deepEqual(c.keptSize(200000, 1), { w: 16000, h: 1 })
})
