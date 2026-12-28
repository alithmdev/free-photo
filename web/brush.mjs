// The brush: bring parts back or take them away, by hand. Pointers and the screen are here, the arithmetic is in paint.mjs.
import W from './words.mjs'
import * as P from './paint.mjs'
import { canvas } from './look.mjs'

const FAINT = 0.3 // how much of the cut away part is still seen
const TURNS = { 0: [1, 0, 0, 0, 1, 0], 90: [0, 1, 0, -1, 0, 1], 180: [-1, 0, 1, 0, -1, 1], 270: [0, -1, 1, 1, 0, 0] }
let width = 40, last = null // the brush size on the screen, and the Undo of the photo painted last
const work = (w, h) => { const c = canvas(w, h); c.getContext('2d', { willReadFrequently: true }).imageSmoothingQuality = 'high'; return c } // kept in memory, not on the graphics chip
const drawn = (src, w, h) => { const c = work(w, h); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c }

/** Opens the brush on photo p in dialog d. keep(paint) takes the result, done() runs after it has closed. */
export function fix(d, p, f, { el, button, touched, keep, done }) {
  const F = W.fix, fw = f.w, fh = f.h, side = p.rot % 180, tw = side ? fh : fw, th = side ? fw : fh
  // from a dot of the turned photo (u, v) to the dot of the photo itself (x, y)
  const [ax, bx, mx, ay, by, my] = TURNS[p.rot], ox = mx * fw, oy = my * fh
  const history = last?.id === p.id && last.steps.now === p.paint ? last.steps : P.steps(p.paint ?? P.blank(fw, fh))
  last = { id: p.id, steps: history }

  let back = true, base = null, levels, seen, img, s = 0, fit = 1, cx = tw / 2, cy = th / 2, cw = 0, ch = 0, dpr = 1
  let pen = null, drag = null, pinch = false, frame = 0, moved = true, all = true, dirty = null
  const fingers = new Map()

  const cv = el('canvas', { role: 'img', 'aria-label': p.name }), ring = el('div', { className: 'ring', hidden: true }), note = el('p', { role: 'status' }, F.opening)
  const under = work(1, 1)

  // ---- drawing
  const later = () => { frame ||= requestAnimationFrame(draw) }
  function draw() {
    frame = 0
    if (!base) return
    const ux = under.getContext('2d'), left = cw / 2 - cx * s, top = ch / 2 - cy * s
    if (moved) {
      ux.setTransform(1, 0, 0, 1, 0, 0); ux.clearRect(0, 0, cw, ch); ux.setTransform(s, 0, 0, s, left, top); ux.translate(tw / 2, th / 2); ux.rotate((p.rot * Math.PI) / 180)
      ux.drawImage(levels.findLast((l) => l.width / fw >= s) ?? levels[0], -fw / 2, -fh / 2, fw, fh)
      seen = ux.getImageData(0, 0, cw, ch).data; all = true
      cv.parentNode.dataset.view = [s / dpr, left / dpr, top / dpr].join()
    }
    let x0 = 0, y0 = 0, x1 = cw, y1 = ch
    if (!all) {
      if (!dirty) return
      const corner = (x, y) => [[x, y], [fh - y, x], [fw - x, fh - y], [y, fw - x]][p.rot / 90], a = corner(dirty.x, dirty.y), b = corner(dirty.x + dirty.w, dirty.y + dirty.h)
      x0 = Math.max(0, Math.floor(left + Math.min(a[0], b[0]) * s) - 1); x1 = Math.min(cw, Math.ceil(left + Math.max(a[0], b[0]) * s) + 1)
      y0 = Math.max(0, Math.floor(top + Math.min(a[1], b[1]) * s) - 1); y1 = Math.min(ch, Math.ceil(top + Math.max(a[1], b[1]) * s) + 1)
    }
    moved = all = false; dirty = null
    if (x0 >= x1 || y0 >= y1) return
    shade(x0, y0, x1, y1, left, top); cv.getContext('2d').putImageData(img, 0, 0, x0, y0, x1 - x0, y1 - y0)
  }
  /** What is kept is drawn as it is. What is cut away is faint, over squares. */
  function shade(x0, y0, x1, y1, left, top) {
    const out = img.data, state = pen?.draft ?? history.now, T = P.TILE, across = Math.ceil(fw / T), box = 8 * dpr
    let ti = -1, tile
    for (let Y = y0; Y < y1; Y++) {
      const v = (Y + 0.5 - top) / s
      for (let X = x0; X < x1; X++) {
        const u = (X + 0.5 - left) / s, j = (Y * cw + X) * 4
        if (u < 0 || v < 0 || u >= tw || v >= th) { out[j + 3] = 0; continue }
        const x = Math.min(fw - 1, Math.floor(ax * u + bx * v + ox)), y = Math.min(fh - 1, Math.floor(ay * u + by * v + oy)), t = Math.floor(y / T) * across + Math.floor(x / T)
        if (t !== ti) { ti = t; tile = state.tiles.get(t) }
        let a = base[y * fw + x]
        if (tile) { const k = ((y % T) * T + (x % T)) * 2; a = P.merge(a, tile[k], tile[k + 1]) }
        const there = seen[j + 3] / 255, m = (a / 255) * there, part = m + (1 - m) * FAINT * there, square = ((Math.floor(X / box) + Math.floor(Y / box)) % 2 ? 214 : 255) * (1 - part)
        out[j] = seen[j] * part + square; out[j + 1] = seen[j + 1] * part + square; out[j + 2] = seen[j + 2] * part + square; out[j + 3] = 255
      }
    }
  }

  // ---- where we look
  function hold() {
    s = Math.max(fit, Math.min(Math.max(fit * 10, 4 * dpr), s))
    const slack = (30 * dpr) / s, one = (c, size, room) => (size * s <= room ? size / 2 : Math.max(room / (2 * s) - slack, Math.min(size - room / (2 * s) + slack, c)))
    cx = one(cx, tw, cw); cy = one(cy, th, ch); moved = true; later()
  }
  /** Zooms to k. The place of the photo that was at `from` on the screen goes to `to`. */
  function zoom(k, from = [cw / 2, ch / 2], to = from) {
    if (!base) return
    const u = cx + (from[0] - cw / 2) / s, v = cy + (from[1] - ch / 2) / s
    s = Math.max(fit, Math.min(Math.max(fit * 10, 4 * dpr), k)); cx = u - (to[0] - cw / 2) / s; cy = v - (to[1] - ch / 2) / s; hold()
  }
  const slide = (x, y) => { if (base) { cx -= x / s; cy -= y / s; hold() } }
  function resize() {
    if (!base) return
    const r = stage.getBoundingClientRect()
    dpr = Math.min(2, devicePixelRatio || 1); cw = cv.width = under.width = Math.max(1, Math.round(r.width * dpr)); ch = cv.height = under.height = Math.max(1, Math.round(r.height * dpr))
    under.getContext('2d').imageSmoothingQuality = 'high'; img = new ImageData(cw, ch)
    const whole = s === fit || !s; fit = Math.max(1e-3, Math.min((cw - 40 * dpr) / tw, (ch - 40 * dpr) / th)); if (whole) s = fit
    hold(); draw() // at once, a canvas that changed its size is empty
  }

  // ---- painting
  const spot = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * cw) / r.width, ((e.clientY - r.top) * ch) / r.height] }
  const inPhoto = ([X, Y]) => { const u = cx + (X - cw / 2) / s, v = cy + (Y - ch / 2) / s; return [ax * u + bx * v + ox, ay * u + by * v + oy] }
  function line(from, to) {
    const r = ((width / 2) * dpr) / s, rect = P.stroke(pen.draft, ...from, ...to, r, 0.3 * r, back) // the soft edge is 15% of the size
    if (rect) { dirty = P.join(dirty, rect); pen.rect = P.join(pen.rect, rect); later() }
  }
  const buttons = () => { undo.disabled = !history.canUndo; redo.disabled = !history.canRedo }
  function finish(stays = true) {
    if (!pen) return
    const { draft, rect } = pen; pen = null
    if (stays) { const next = P.end(draft); if (next !== history.now) { history.push(next); touched() } } else { dirty = P.join(dirty, rect); later() }
    buttons()
  }
  const step = (to) => { finish(); history[to](); all = true; later(); buttons() }
  // a finger that has only just landed was the first of two, not a stroke
  const young = (e) => pen && pen.touch && e.timeStamp - pen.since < 500 && pen.far < 30 * dpr
  const two = () => { if (fingers.size < 2) return null; const [a, b] = fingers.values(); return { mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], apart: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 } }

  function down(e) {
    if (!base) return
    e.preventDefault()
    try { stage.setPointerCapture(e.pointerId) } catch { /* the pointer is gone already */ }
    const at = spot(e)
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, at)
      if (fingers.size === 2 && !(pen && !pen.touch)) { finish(!young(e)); pinch = true }
      if (pinch || fingers.size > 1) return
    } else if (e.button === 1 || e.button === 2) { drag = { id: e.pointerId, at }; return } else if (e.button !== 0) return
    if (pen) { if (!(pen.touch && e.pointerType === 'pen')) return; finish(false) } // the pen wins over a resting hand
    pen = { id: e.pointerId, touch: e.pointerType === 'touch', draft: P.begin(history.now), start: at, last: inPhoto(at), far: 0, since: e.timeStamp, rect: null }
    note.textContent = ''
    line(pen.last, pen.last)
  }
  function move(e) {
    hover(e)
    if (fingers.has(e.pointerId)) {
      const before = two(); fingers.set(e.pointerId, spot(e))
      if (pinch) { const now = two(); if (now) zoom((s * now.apart) / before.apart, before.mid, now.mid); return }
    }
    if (drag?.id === e.pointerId) { const at = spot(e); slide(at[0] - drag.at[0], at[1] - drag.at[1]); drag.at = at; return }
    if (pen?.id !== e.pointerId) return
    const many = e.getCoalescedEvents?.()
    for (const one of many?.length ? many : [e]) { const at = spot(one), to = inPhoto(at); pen.far = Math.max(pen.far, Math.hypot(at[0] - pen.start[0], at[1] - pen.start[1])); line(pen.last, to); pen.last = to }
  }
  function up(e) {
    fingers.delete(e.pointerId); if (!fingers.size) pinch = false
    if (drag?.id === e.pointerId) drag = null
    if (pen?.id === e.pointerId) finish(e.type !== 'pointercancel' || !young(e))
  }
  function hover(e) {
    ring.hidden = e.pointerType === 'touch'
    const r = stage.getBoundingClientRect()
    Object.assign(ring.style, { left: e.clientX - r.left + 'px', top: e.clientY - r.top + 'px', width: width + 'px', height: width + 'px' })
  }
  const wheel = (e) => { e.preventDefault(); zoom(s * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.002)), spot(e)) }
  const stage = el('div', { className: 'stage', onpointerdown: down, onpointermove: move, onpointerup: up, onpointercancel: up, onpointerleave: () => { ring.hidden = true }, onwheel: wheel, oncontextmenu: (e) => e.preventDefault() }, cv, ring, note)

  // ---- the buttons
  const tool = (yes, text) => button(text, () => { back = yes; for (const [b, v] of [[bring, true], [take, false]]) b.setAttribute('aria-pressed', back === v) }, { 'aria-pressed': back === yes })
  const bring = tool(true, F.back), take = tool(false, F.away)
  const undo = button(W.undo, () => step('undo'), { id: 'brush-undo' }), redo = button(W.redo, () => step('redo'), { id: 'brush-redo' })
  const range = el('input', { type: 'range', id: 'width', min: 8, max: 120, value: width, oninput: (e) => { width = +e.target.value } })
  const near = button('+', () => zoom(s * 1.5), { id: 'zoom-in', 'aria-label': F.closer }), far = button('−', () => zoom(s / 1.5), { id: 'zoom-out', 'aria-label': F.farther })
  buttons()
  d.replaceChildren(
    el('div', { className: 'strip' }, el('div', { className: 'pick', role: 'group', 'aria-label': F.tools }, bring, take), el('span', { className: 'gap' }), button(W.done, () => d.close(), { className: 'main', id: 'brush-done' })),
    stage,
    el('div', { className: 'strip' }, el('label', {}, F.size, range), undo, redo, far, near, el('span', { className: 'note' }, matchMedia('(pointer: coarse)').matches ? F.touch : F.mouse)))
  d.setAttribute('aria-label', F.open)
  d.onkeydown = (e) => {
    const k = e.key.toLowerCase()
    if (e.ctrlKey || e.metaKey) { if (k === 'z' || k === 'y') { e.preventDefault(); step(k === 'y' || e.shiftKey ? 'redo' : 'undo') } return }
    if (k === '+' || k === '=' || k === '-') { e.preventDefault(); zoom(k === '-' ? s / 1.5 : s * 1.5) }
    const by = { arrowleft: [1, 0], arrowright: [-1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k]
    if (by && e.target !== range) { e.preventDefault(); slide(by[0] * 40 * dpr, by[1] * 40 * dpr) }
  }
  const watch = new ResizeObserver(resize)
  d.onclose = () => {
    finish(); watch.disconnect(); cancelAnimationFrame(frame); d.replaceChildren(); base = levels = seen = img = null
    const paint = history.now
    if (paint !== p.paint && (p.paint || paint.tiles.size)) keep(paint)
    done?.()
  }
  d.showModal(); bring.focus()

  // ---- the photo and its cut, in the size the photo is kept at
  async function load() {
    const full = await f.full(), made = [drawn(full, fw, fh)]
    full.width = full.height = 1
    while (made.at(-1).width > 900) made.push(drawn(made.at(-1), made.at(-1).width / 2, made.at(-1).height / 2))
    const cut = drawn(f.mask, fw, fh), dots = cut.getContext('2d').getImageData(0, 0, fw, fh).data, a = new Uint8Array(fw * fh)
    let kept = 0
    for (let i = 0; i < a.length; i++) { a[i] = dots[i * 4 + 3]; if (a[i] > 127) kept++ }
    cut.width = cut.height = 1
    if (!stage.isConnected) return
    levels = made; base = a
    note.textContent = kept < a.length / 1000 ? F.nothing : ''
    watch.observe(stage); resize(); stage.dataset.ready = '1'
  }
  load().catch((e) => { console.error(e); note.textContent = F.failed })
}
