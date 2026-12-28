// What can be done to a photo, as plain numbers. Nothing here touches the screen.
import en from './words.mjs'
let last = 0
export const photo = (file, name, w, h) => ({ id: 'f' + ++last, file, name, w, h, rot: 0, shape: 'as', at: [0.5, 0.5], zoom: 1, light: 0, contrast: 0, warmth: 0, back: 'keep' })
export const again = (p) => ({ ...p, id: 'f' + ++last })
export const SHAPES = { as: 0, square: 1, portrait: 4 / 5, story: 9 / 16, wide: 16 / 9, print: 3 / 2, passport: 1 }

export const change = (list, ids, set) => list.map((p) => (ids.has(p.id) ? { ...p, ...(typeof set === 'function' ? set(p) : set) } : p))
export const turned = (p) => (p.rot % 180 ? { w: p.h, h: p.w } : { w: p.w, h: p.h })

/** The part of the turned photo that stays, in its own dots. */
export function keep(p) {
  const { w, h } = turned(p)
  let r = SHAPES[p.shape] || w / h
  if (p.shape === 'print' && h > w) r = 1 / r // a standing photo gets a standing print
  const k = 1 / Math.max(1, p.zoom), bw = Math.min(w, h * r) * k, bh = bw / r
  const x = Math.min(w - bw, Math.max(0, p.at[0] * w - bw / 2)), y = Math.min(h - bh, Math.max(0, p.at[1] * h - bh / 2))
  return { x, y, w: bw, h: bh }
}
/** Size of the saved picture. A photo is never made larger than it is. */
export function outSize(p, long = 0) {
  const b = keep(p), k = long ? Math.min(1, long / Math.max(b.w, b.h)) : 1
  return { w: Math.max(1, Math.round(b.w * k)), h: Math.max(1, Math.round(b.h * k)) }
}

/** Three lists of 256 numbers: what each red, green and blue becomes. Null when nothing changes. */
export function colors({ light, contrast, warmth }) {
  if (!light && !contrast && !warmth) return null
  const g = 2 ** (-light / 100), c = 1 + contrast / 125 + (contrast > 0 ? (contrast / 100) ** 2 * 0.4 : 0)
  const one = (gain) => Uint8ClampedArray.from({ length: 256 }, (_, i) => { const v = Math.min(1, (i / 255) * gain) ** g; return ((v - 0.5) * c + 0.5) * 255 })
  return [one(1 + warmth / 500), one(1 + warmth / 2500), one(1 - warmth / 500)]
}

export const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
/** A photo with a clear background can't be a JPG. */
export const typeFor = (p, type) => (p.back === 'clear' && type === 'jpg' ? 'png' : type)

/**
 * Finds the best picture under `most` bytes. make(quality, scale) gives { size }.
 * First less quality, and only when that isn't enough, fewer dots.
 */
export async function under(most, type, make) {
  if (!most) return make(0.92, 1)
  let best = null, scale = 1
  for (let round = 0; round < 12; round++) {
    const top = await make(0.92, scale)
    if (top.size <= most) return top
    if (type === 'png') { scale *= Math.max(0.5, Math.min(0.92, Math.sqrt(most / top.size))); continue }
    const low = await make(0.6, scale)
    if (low.size > most) { scale *= Math.max(0.4, Math.min(0.92, Math.sqrt(most / low.size))); continue }
    best = low
    for (let lo = 0.6, hi = 0.92, i = 0; i < 5; i++) { const q = (lo + hi) / 2, got = await make(q, scale); if (got.size <= most) { best = got; lo = q } else hi = q }
    return best
  }
  return best
}

/** Names for saving: no two the same, no signs a computer refuses. */
export function names(list, type, plain = en.file.name) {
  const used = new Map()
  return list.map((p) => {
    const base = p.name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || plain
    let n = base, i = 1
    while (used.has(n.toLowerCase())) n = base + ' ' + ++i
    used.set(n.toLowerCase(), 1)
    return n + '.' + typeFor(p, type)
  })
}

/** Undo and redo over whole lists. Quick changes of the same kind (a slider) count as one step. */
export function past(first, most = 200) {
  let list = [first], at = 0, kind = null
  return {
    get now() { return list[at] }, get canUndo() { return at > 0 }, get canRedo() { return at < list.length - 1 },
    set(next, k = null) { if (next === list[at]) return; const same = k && k === kind && at === list.length - 1 && at > 0; list = same ? [...list.slice(0, at), next] : [...list.slice(0, at + 1), next].slice(-most); at = list.length - 1; kind = k },
    undo() { kind = null; if (at > 0) at--; return list[at] }, redo() { kind = null; if (at < list.length - 1) at++; return list[at] },
  }
}

/** The size a picture is kept at. It counts all dots, so a long screenshot keeps its width and stays readable. */
export function keptSize(w, h, dots = 36e6, side = 16000) {
  const k = Math.min(1, Math.sqrt(dots / (w * h)), side / Math.max(w, h))
  return k === 1 ? { w, h } : { w: Math.max(1, Math.floor(w * k)), h: Math.max(1, Math.floor(h * k)) }
}
