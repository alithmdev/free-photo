// Opens photos and draws them the way they will be saved.
import * as C from './core.mjs'
import { kindOf } from './jpeg.mjs'
import { cleanEdges, sharpen, toAlpha } from './mask.mjs'
import { apply } from './paint.mjs'

export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) })
const paint = (src, w = src.width, h = src.height) => { const c = canvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c }
const SMALL = 1100

/** Gives { name, w, h, open(small) }. Full-size dots are only held while they are needed. */
export async function openFile(file) {
  const fail = (why) => Object.assign(new Error(why), { why }), bytes = new Uint8Array(await file.arrayBuffer())
  if (!bytes.length) throw fail('empty')
  const kind = kindOf(bytes)
  if (!kind || kind === 'pdf') throw fail('unknown')
  let blob = new Blob([bytes])
  try {
    let full
    if (kind === 'heic') { full = await heic(file, bytes); blob = await new Promise((r) => full.toBlob(r, 'image/jpeg', 0.97)) } else full = await createImageBitmap(blob)
    const { w, h } = C.keptSize(full.width, full.height), less = w < full.width, s = Math.min(1, SMALL / Math.max(w, h)), small = paint(full, w * s, h * s)
    full.close?.()
    return { name: file.name, w, h, less, small, full: async () => { const b = await createImageBitmap(blob), c = paint(b, w, h); b.close(); return c }, cuts: {} }
  } catch (e) { console.warn(e); throw fail('broken') }
}

let helper, asked = 0
async function heic(file, bytes) { // Safari reads iPhone photos itself, other browsers get help from libheif
  try { const b = await createImageBitmap(file), c = paint(b); b.close(); return c } catch { /* not this browser */ }
  helper ??= new Worker(new URL('./heic.mjs', import.meta.url), { type: 'module' })
  const got = await ask(helper, { bytes: bytes.slice() }), c = canvas(got.w, got.h)
  c.getContext('2d').putImageData(new ImageData(got.pixels, got.w, got.h, { colorSpace: got.colors }), 0, 0)
  return c
}
/** One question to a helper in the background, one answer. */
export function ask(worker, message, onStep = () => {}) {
  const id = ++asked
  return new Promise((yes, no) => {
    const end = (f, v) => { worker.removeEventListener('message', hear); worker.removeEventListener('error', bad); f(v) }
    const bad = (e) => end(no, new Error(e.message || 'helper stopped')), hear = ({ data }) => { if (data.id !== id) return; if (data.step !== undefined) return onStep(data.step); data.error ? end(no, new Error(data.error)) : end(yes, data) }
    worker.addEventListener('message', hear); worker.addEventListener('error', bad); worker.postMessage({ id, ...message })
  })
}

let cutter
/** Finds the subject once per photo. Afterwards every size of it is quick. */
export async function findSubject(f, onStep) {
  if (f.mask) return
  cutter ??= new Worker(new URL('./cut.mjs', import.meta.url), { type: 'module' })
  try {
    const n = 640, c = paint(f.small, n, n), rgba = c.getContext('2d').getImageData(0, 0, n, n).data, got = await ask(cutter, { rgba, n }, onStep), a = toAlpha(got.mask, got.stretch), m = canvas(got.n, got.n), d = new ImageData(got.n, got.n)
    for (let i = 0; i < a.length; i++) d.data[i * 4 + 3] = a[i]
    m.getContext('2d').putImageData(d, 0, 0)
    const fine = paint(m, f.small.width, f.small.height), fx = fine.getContext('2d'), soft = fx.getImageData(0, 0, fine.width, fine.height), alpha = new Uint8ClampedArray(soft.data.length / 4)
    for (let i = 0; i < alpha.length; i++) alpha[i] = soft.data[i * 4 + 3]
    const clear = sharpen(f.small.getContext('2d').getImageData(0, 0, fine.width, fine.height).data, alpha, fine.width, fine.height)
    for (let i = 0; i < alpha.length; i++) soft.data[i * 4 + 3] = clear[i]
    fx.putImageData(soft, 0, 0); f.mask = fine
  } catch (e) { cutter.terminate(); cutter = null; throw e }
}
function cutOut(f, src, paint) {
  const c = canvas(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'; x.drawImage(f.mask, 0, 0, c.width, c.height)
  const a = x.getImageData(0, 0, c.width, c.height).data
  x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0)
  const d = x.getImageData(0, 0, c.width, c.height)
  const orig = paint && d.data.slice()
  for (let i = 3; i < a.length; i += 4) d.data[i] = a[i]
  cleanEdges(d.data, c.width, c.height)
  if (paint) apply(d.data, orig, c.width, c.height, paint) // what the brush did
  x.putImageData(d, 0, 0)
  return c
}

// the screen size of the cut is kept, one without painting and the painted one that was drawn last
function smallCut(f, paint) {
  if (!paint) return (f.cuts.small ??= cutOut(f, f.small))
  if (f.cuts.painted?.n !== paint.n) f.cuts.painted = { n: paint.n, c: cutOut(f, f.small, paint) }
  return f.cuts.painted.c
}

/** Draws photo p. small: for the screen, quick. original: without any change except turning. */
export async function draw(p, f, { long = 0, small = true, original = false } = {}) {
  if (original) p = { ...p, back: 'keep', light: 0, contrast: 0, warmth: 0 }
  const b = C.keep(p), out = C.outSize(p, long), cutting = p.back !== 'keep' && f.mask
  let src = small && !cutting ? f.small : null
  if (!src) { if (small) src = smallCut(f, p.paint); else { src = await f.full(); if (cutting) src = cutOut(f, src, p.paint) } }
  const c = canvas(out.w, out.h), x = c.getContext('2d', { willReadFrequently: true }), k = out.w / b.w
  x.imageSmoothingQuality = 'high'; x.setTransform(k, 0, 0, k, -b.x * k, -b.y * k)
  const t = C.turned(p); x.translate(t.w / 2, t.h / 2); x.rotate((p.rot * Math.PI) / 180)
  let from = src // halving first keeps a big photo clean when it becomes much smaller
  while (!small && (from.width / p.w) > k * 2.2 && from.width > 400) from = paint(from, from.width / 2, from.height / 2)
  x.drawImage(from, -p.w / 2, -p.h / 2, p.w, p.h); x.setTransform(1, 0, 0, 1, 0, 0)
  const lut = C.colors(p)
  if (lut) { const d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { a[i] = lut[0][a[i]]; a[i + 1] = lut[1][a[i + 1]]; a[i + 2] = lut[2][a[i + 2]] } x.putImageData(d, 0, 0) }
  if (cutting && p.back !== 'clear') { x.globalCompositeOperation = 'destination-over'; x.fillStyle = p.back; x.fillRect(0, 0, c.width, c.height) }
  return c
}

/** The finished file as a Blob. Drawing it new leaves every hidden note behind. */
export async function make(p, f, { type, long, most }) {
  const t = C.typeFor(p, type), full = await draw(p, f, { long, small: false })
  if (t === 'jpg') { const x = full.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, full.width, full.height) }
  return C.under(most, t, (q, s) => new Promise((yes, no) => (s === 1 ? full : paint(full, full.width * s, full.height * s)).toBlob((b) => (b ? yes(b) : no(new Error('too big'))), C.TYPES[t], q)))
}
