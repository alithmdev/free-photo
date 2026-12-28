// What the brush painted, as plain numbers. Two see-through values for each dot of the photo: how much was
// brought back and how much was taken away. They are kept in small squares, only where the brush has been.
// A state is never changed: a new one shares every square the stroke didn't touch.
export const TILE = 128
const across = (s) => Math.ceil(s.w / TILE)
let serial = 0

export const blank = (w, h) => ({ n: ++serial, w, h, tiles: new Map(), bytes: 0 })
/** The next state, open for one stroke. */
export const begin = (s) => ({ n: ++serial, w: s.w, h: s.h, tiles: new Map(s.tiles), own: new Set(), from: s })
/** The finished stroke as a state. The old one when nothing changed. */
export const end = (d) => (d.own.size ? { n: d.n, w: d.w, h: d.h, tiles: d.tiles, bytes: d.own.size * TILE * TILE * 2 } : d.from)

/** What was [brought back, taken away] at one dot. */
export function at(s, x, y) {
  const t = s.tiles.get(Math.floor(y / TILE) * across(s) + Math.floor(x / TILE)), k = ((y % TILE) * TILE + (x % TILE)) * 2
  return t ? [t[k], t[k + 1]] : [0, 0]
}
/** The see-through value of a dot, from the automatic cut and the painting. */
export const merge = (base, add, sub) => Math.min(Math.max(base, add), 255 - sub)

/**
 * Paints along a line with a round brush of radius r, whose outer `soft` dots fade out.
 * Gives the rectangle that may have changed, or null when the line is outside the photo.
 */
export function stroke(d, x0, y0, x1, y1, r, soft, back) {
  const parts = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (2 * r))) // short parts keep the work near the line
  let rect = null
  for (let i = 0; i < parts; i++) {
    const a = i / parts, b = (i + 1) / parts
    rect = join(rect, part(d, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, r, soft, back))
  }
  return rect
}
export function join(a, b) {
  if (!a || !b) return a ?? b
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}
function part(d, ax, ay, bx, by, r, soft, back) {
  const left = Math.max(0, Math.floor(Math.min(ax, bx) - r)), top = Math.max(0, Math.floor(Math.min(ay, by) - r)), right = Math.min(d.w, Math.ceil(Math.max(ax, bx) + r)), bottom = Math.min(d.h, Math.ceil(Math.max(ay, by) + r))
  if (!(left < right && top < bottom)) return null
  const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy, outer = r * r, inner = (r - soft) ** 2
  for (let ty = Math.floor(top / TILE); ty * TILE < bottom; ty++) for (let tx = Math.floor(left / TILE); tx * TILE < right; tx++) {
    const i = ty * across(d) + tx, x1 = Math.min(right, (tx + 1) * TILE), y1 = Math.min(bottom, (ty + 1) * TILE)
    let tile = d.tiles.get(i), own = d.own.has(i)
    for (let y = Math.max(top, ty * TILE); y < y1; y++) for (let x = Math.max(left, tx * TILE); x < x1; x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay, u = long ? Math.max(0, Math.min(1, (px * dx + py * dy) / long)) : 0, ex = px - u * dx, ey = py - u * dy, q = ex * ex + ey * ey
      if (q >= outer) continue
      const c = q > inner ? Math.round((255 * (r - Math.sqrt(q))) / soft) : 255, k = ((y - ty * TILE) * TILE + x - tx * TILE) * 2, a = tile ? tile[k] : 0, s = tile ? tile[k + 1] : 0
      const na = back ? Math.max(a, c) : Math.min(a, 255 - c), ns = back ? Math.min(s, 255 - c) : Math.max(s, c)
      if (na === a && ns === s) continue
      if (!own) { tile = tile ? tile.slice() : new Uint8Array(TILE * TILE * 2); d.tiles.set(i, tile); d.own.add(i); own = true } // the state before keeps its square
      tile[k] = na; tile[k + 1] = ns
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top }
}

/**
 * Puts the painting on a cut picture of w × h, which may be smaller than the photo.
 * rgba: the cut, changed here. orig: the same picture before the cut. What is brought back gets its own colors.
 */
export function apply(rgba, orig, w, h, s) {
  const sx = s.w / w, sy = s.h / h, cols = across(s), steps = sx > 1.01 || sy > 1.01 ? [0.25, 0.75] : [0.5]
  for (const [i, tile] of s.tiles) {
    const left = (i % cols) * TILE, top = Math.floor(i / cols) * TILE, right = Math.min(s.w, left + TILE), bottom = Math.min(s.h, top + TILE)
    for (let y = Math.max(0, Math.ceil(top / sy - 0.5)); y < h && (y + 0.5) * sy < bottom; y++) for (let x = Math.max(0, Math.ceil(left / sx - 0.5)); x < w && (x + 0.5) * sx < right; x++) {
      let add = 0, sub = 0
      for (const v of steps) for (const u of steps) {
        const px = Math.min(right - 1, Math.max(left, Math.floor((x + u) * sx))), py = Math.min(bottom - 1, Math.max(top, Math.floor((y + v) * sy))), k = ((py - top) * TILE + px - left) * 2
        add += tile[k]; sub += tile[k + 1]
      }
      add = Math.round(add / steps.length ** 2); sub = Math.round(sub / steps.length ** 2)
      const j = (y * w + x) * 4, base = rgba[j + 3], out = merge(base, add, sub)
      if (add && add >= base) { rgba[j] = orig[j]; rgba[j + 1] = orig[j + 1]; rgba[j + 2] = orig[j + 2]; rgba[j + 3] = Math.min(out, orig[j + 3]) } else rgba[j + 3] = out
    }
  }
}

/** Undo and redo for the brush. A step costs the squares it made; over the cap the oldest steps go. */
export function steps(first, cap = 200e6) {
  let list = [first], at = 0, bytes = 0
  return {
    cap, get now() { return list[at] }, get bytes() { return bytes }, get canUndo() { return at > 0 }, get canRedo() { return at < list.length - 1 },
    push(next) {
      if (next === list[at]) return
      for (const s of list.splice(at + 1)) bytes -= s.bytes
      list.push(next); at++; bytes += next.bytes
      while (bytes > cap && at > 0) { list.shift(); at--; bytes -= list[0].bytes }
    },
    undo() { if (at > 0) at--; return list[at] }, redo() { if (at < list.length - 1) at++; return list[at] },
  }
}
