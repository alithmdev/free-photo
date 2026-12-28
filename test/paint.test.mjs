import test from 'node:test'
import assert from 'node:assert/strict'
import * as P from '../web/paint.mjs'
const BACK = true, AWAY = false
const paint = (state, line, back, r = 20, soft = 6) => { const d = P.begin(state); P.stroke(d, ...line, r, soft, back); return P.end(d) }
const alpha = (state, x, y, base) => P.merge(base, ...P.at(state, x, y))
const bytes = (s) => { const all = new Uint8Array(s.w * s.h * 2); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) all.set(P.at(s, x, y), (y * s.w + x) * 2); return all }

test('bring back and take away change the see-through values', () => {
  const none = P.blank(400, 300), back = paint(none, [50, 50, 150, 50], BACK), away = paint(none, [50, 50, 150, 50], AWAY)
  assert.deepEqual([alpha(back, 100, 50, 0), alpha(back, 100, 50, 90), alpha(back, 100, 200, 0)], [255, 255, 0])
  assert.deepEqual([alpha(away, 100, 50, 255), alpha(away, 100, 50, 90), alpha(away, 100, 200, 255)], [0, 0, 255])
  assert.equal(alpha(paint(back, [100, 50, 100, 50], AWAY), 100, 50, 200), 0, 'the later stroke wins')
  assert.equal(alpha(paint(away, [100, 50, 100, 50], BACK), 100, 50, 0), 255, 'the later stroke wins')
})
test('the edge of the brush is soft', () => {
  const s = paint(P.blank(200, 200), [100, 100, 100, 100], BACK), a = (x) => alpha(s, x, 100, 0)
  assert.equal(a(100), 255); assert.equal(a(112), 255); assert.ok(a(116) > 90 && a(116) < 190, a(116)); assert.equal(a(121), 0)
  for (let x = 101; x < 125; x++) assert.ok(a(x) <= a(x - 1), 'fades evenly at ' + x)
  const twice = paint(s, [100, 100, 100, 100], BACK)
  assert.equal(alpha(twice, 116, 100, 0), a(116), 'holding still does not harden the edge')
})
test('strokes out of bounds', () => {
  const none = P.blank(300, 200), d = P.begin(none)
  assert.equal(P.stroke(d, -500, -500, -100, -90, 20, 6, BACK), null)
  assert.equal(P.end(d), none, 'nothing painted, nothing changes')
  const e = P.begin(none), rect = P.stroke(e, -400, 100, 700, 100, 20, 6, BACK)
  assert.ok(rect.x === 0 && rect.w === 300 && rect.y >= 79 && rect.y + rect.h <= 121, JSON.stringify(rect))
  const through = P.end(e); assert.deepEqual([alpha(through, 0, 100, 0), alpha(through, 299, 100, 0), alpha(through, 150, 130, 0)], [255, 255, 0])
  const huge = paint(none, [1e5, 1e5, -1e5, -1e5], AWAY, 1000, 300); assert.equal(alpha(huge, 299, 199, 255), 0)
})
test('a long quick move leaves no gaps', () => {
  const s = paint(P.blank(1000, 1000), [10, 10, 990, 990], BACK, 8, 2)
  for (let i = 12; i < 988; i++) assert.equal(alpha(s, i, i, 0), 255, 'gap at ' + i)
  assert.ok(s.tiles.size < 30, 'only the touched parts are kept: ' + s.tiles.size)
})
test('undo and redo give the exact bytes back', () => {
  const h = P.steps(P.blank(500, 400)), seen = [bytes(h.now)]
  for (const [line, back] of [[[30, 30, 400, 300], BACK], [[30, 300, 400, 30], AWAY], [[200, 100, 260, 160], BACK]]) { h.push(paint(h.now, line, back)); seen.push(bytes(h.now)) }
  assert.ok(Buffer.compare(seen[2], seen[3]) !== 0)
  for (let i = 2; i >= 0; i--) { assert.equal(h.canUndo, true); assert.deepEqual(bytes(h.undo()), seen[i], 'undo ' + i) }
  assert.equal(h.canUndo, false)
  for (let i = 1; i <= 3; i++) assert.deepEqual(bytes(h.redo()), seen[i], 'redo ' + i)
  assert.equal(h.canRedo, false)
  h.undo(); h.push(paint(h.now, [5, 5, 5, 5], BACK)); assert.equal(h.canRedo, false, 'a new stroke ends redo')
})
test('undo memory has a cap and the oldest steps go first', () => {
  const step = P.TILE * P.TILE * 2, h = P.steps(P.blank(1024, 1024), step * 10), made = []
  for (let i = 0; i < 40; i++) { const y = 64 + 128 * (i % 8); h.push(paint(h.now, [64, y, 64 + i, y], i % 2 === 0)); made.push(h.now); assert.ok(h.bytes <= step * 10, 'over the cap at ' + i) }
  assert.equal(h.now, made[39])
  let n = 0; while (h.canUndo) { h.undo(); n++ }
  assert.ok(n >= 5 && n <= 10, n); assert.equal(h.now, made[39 - n], 'the newest steps are the ones kept')
  assert.equal(P.steps(P.blank(9, 9)).cap, 200e6)
})
test('brought back parts have the untouched colors of the photo', () => {
  const w = 40, h = 40, orig = new Uint8ClampedArray(w * h * 4), cut = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) { orig.set([200, 100, 50, 255], i * 4); cut.set([1, 2, 3, i % w < 20 ? 100 : 255], i * 4) } // the cut has other colors, as after cleaning the edges
  const s = paint(paint(P.blank(w, h), [8, 8, 8, 8], BACK, 6, 1), [30, 30, 30, 30], AWAY, 6, 1), out = cut.slice()
  P.apply(out, orig, w, h, s)
  const px = (a, x, y) => [...a.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]
  assert.deepEqual(px(out, 8, 8), [200, 100, 50, 255]); assert.deepEqual(px(out, 30, 30), [1, 2, 3, 0])
  assert.deepEqual(px(out, 18, 30), px(cut, 18, 30), 'what was not painted stays as it was')
})
test('the same painting on a smaller picture', () => {
  const s = paint(P.blank(1000, 800), [100, 100, 500, 100], BACK, 60, 18), w = 250, h = 200, out = new Uint8ClampedArray(w * h * 4), orig = new Uint8ClampedArray(w * h * 4).fill(255)
  P.apply(out, orig, w, h, s)
  const a = (x, y) => out[(y * w + x) * 4 + 3]
  assert.deepEqual([a(25, 25), a(120, 25), a(32, 25), a(200, 150)], [255, 255, 255, 0])
})
test('a see-through part of the photo stays see-through when brought back', () => {
  const orig = new Uint8ClampedArray(64 * 4), out = new Uint8ClampedArray(64 * 4)
  P.apply(out, orig, 8, 8, paint(P.blank(8, 8), [4, 4, 4, 4], BACK, 9, 1))
  assert.equal(out[3], 0)
})
