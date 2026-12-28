import W, { LOCALE } from './lang.mjs'
import * as C from './core.mjs'
import { openFile, findSubject, draw, make } from './look.mjs'
import { zip } from './zip.mjs'
import { fix } from './brush.mjs'
import { give, unsaved, forComputer, installed } from './give.mjs'

const $ = (id) => document.getElementById(id), files = new Map(), history = C.past([])
let photos = [], chosen = new Set(), anchor = null, focus = null, dirty = false, fileNo = 0, out = { type: 'jpg', long: 0, most: 0 }, tint = '#bcd7e8'
function el(tag, set = {}, ...kids) {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(set)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'role') n[k] = v; else if (v != null) n.setAttribute(k, v)
  n.append(...kids.flat().filter((k) => k != null && k !== false)); return n
}
const button = (text, onclick, set = {}) => el('button', { type: 'button', onclick, ...set }, text)
let hush
function say(text, bad = false, stay = false) { $('said').textContent = text; $('said').className = bad ? 'bad' : ''; clearTimeout(hush); if (!stay) hush = setTimeout(() => { $('said').textContent = '' }, bad ? 12000 : 5000) }
const tenths = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const size = (n) => (n > 1e6 ? tenths.format(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB')
const target = () => (chosen.size ? chosen : new Set(photos.map((p) => p.id))), lead = () => photos.find((p) => chosen.has(p.id)) ?? photos[0]

// ---- state
function mark(yes) { dirty = yes; unsaved(yes && photos.length > 0) }
function put(next) { photos = next; mark(true); chosen = new Set([...chosen].filter((id) => photos.some((p) => p.id === id))); show() }
function change(next, kind) { if (next !== photos) { history.set(next, kind); put(next) } }
const edit = (set, kind) => change(C.change(photos, target(), set), kind && kind + [...target()].join())
const card = (id) => $('sheet').querySelector(`[data-id="${id}"]`)

// ---- the film
const waiting = new Set(); let busy = false
const near = new IntersectionObserver((l) => { for (const e of l) { e.target.near = e.isIntersecting; if (e.isIntersecting) { waiting.add(e.target.dataset.id); feed() } } }, { rootMargin: '400px' })
const lookOf = ({ id, file, name, ...rest }) => JSON.stringify(rest) + (files.get(file).mask ? 1 : 0)
async function feed() {
  if (busy) return
  busy = true
  try {
    while (waiting.size) {
      const id = waiting.values().next().value, p = photos.find((x) => x.id === id), li = card(id); waiting.delete(id)
      if (!p || !li?.near) continue
      const want = lookOf(p); if (li.dataset.look === want) continue
      const c = await draw(p, files.get(p.file), { long: 210 * Math.min(2, Math.max(1.4, devicePixelRatio || 1)) })
      if (p.back === 'clear') c.className = 'see'
      li.querySelector('.pic').replaceChildren(c); li.dataset.look = want
    }
  } catch (e) { console.error(e) } finally { busy = false }
}
const ring = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 200 200'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M44 22C96 2 178 10 192 78c12 66-40 112-104 112C28 190 0 146 8 92 14 50 48 18 116 14c22-1 42 6 54 14'); p.setAttribute('pathLength', '1'); p.setAttribute('vector-effect', 'non-scaling-stroke'); s.append(p); return s }
function show() {
  const any = photos.length > 0, ol = $('sheet'), old = new Map([...ol.children].map((li) => [li.dataset.id, li]))
  $('start').hidden = any; ol.hidden = $('side').hidden = $('tools').hidden = !any
  $('langs').hidden = files.size > 0 // another language is another page: only before photos are added, so no work gets lost
  photos.forEach((p, i) => {
    let li = old.get(p.id); old.delete(p.id)
    if (!li) { li = el('li', { role: 'option' }, el('div', { className: 'pic' }, el('i', {}, '…')), el('b', {}, p.name), ring()); li.dataset.id = p.id; near.observe(li) }
    if (ol.children[i] !== li) ol.insertBefore(li, ol.children[i] ?? null)
    li.setAttribute('aria-selected', chosen.has(p.id)); li.setAttribute('aria-label', W.photoOf(i + 1, photos.length, p.name)); li.tabIndex = (photos.some((x) => x.id === focus) ? focus === p.id : i === 0) ? 0 : -1
    if (li.dataset.look && li.dataset.look !== lookOf(p)) waiting.add(p.id)
  })
  for (const li of old.values()) { near.unobserve(li); li.remove() }
  $('undo').disabled = !history.canUndo; $('redo').disabled = !history.canRedo
  $('save').textContent = W.save(chosen.size || photos.length)
  feed(); if (any) side()
}
$('sheet').setAttribute('role', 'listbox'); $('sheet').setAttribute('aria-multiselectable', 'true')
const toggle = (id) => { chosen.has(id) ? chosen.delete(id) : chosen.add(id); anchor = id }
$('sheet').addEventListener('click', (e) => {
  const li = e.target.closest('li'); if (!li) { chosen = new Set(); return show() }
  const id = li.dataset.id
  if (e.shiftKey && anchor) { const [a, b] = [anchor, id].map((x) => photos.findIndex((p) => p.id === x)).sort((x, y) => x - y); for (const p of photos.slice(a, b + 1)) chosen.add(p.id) } else toggle(id)
  focus = id; show(); li.focus()
})
$('sheet').addEventListener('dblclick', (e) => { const li = e.target.closest('li'); if (li) closer(li.dataset.id) })
$('sheet').addEventListener('keydown', (e) => {
  const li = e.target.closest('li'); if (!li) return
  const i = photos.findIndex((p) => p.id === li.dataset.id), row = getComputedStyle($('sheet')).gridTemplateColumns.split(' ').length, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row, Home: -i, End: photos.length - 1 - i }[e.key]
  if (by !== undefined) { e.preventDefault(); focus = photos[Math.max(0, Math.min(photos.length - 1, i + by))].id; show(); card(focus).focus() }
  if (e.key === ' ') { e.preventDefault(); toggle(li.dataset.id); focus = li.dataset.id; show() }
  if (e.key === 'Enter') { e.preventDefault(); closer(li.dataset.id) }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (!chosen.has(li.dataset.id)) chosen = new Set([li.dataset.id]); drop() }
})
function drop() { const at = photos.findIndex((p) => target().has(p.id)), ids = target(), next = photos.filter((p) => !ids.has(p.id)); focus = next[Math.min(at, next.length - 1)]?.id; chosen = new Set(); change(next); card(focus)?.focus() }
addEventListener('keydown', (e) => {
  if ($('near').open || $('fix').open || /TEXTAREA|SELECT/.test(e.target.tagName) || !(e.ctrlKey || e.metaKey) || !photos.length) return
  const k = e.key.toLowerCase()
  if (k === 'z' || k === 'y') { e.preventDefault(); put(k === 'y' || e.shiftKey ? history.redo() : history.undo()) }
  if (k === 'a') { e.preventDefault(); chosen = new Set(photos.map((p) => p.id)); show() }
  if (k === 's') { e.preventDefault(); save() }
})

// ---- the brush
const fixable = (p) => p.back !== 'keep' && !!files.get(p.file).mask
function brush(id, done) {
  const p = photos.find((x) => x.id === id)
  fix($('fix'), p, files.get(p.file), { el, button, done, touched: () => mark(true), keep: (paint) => change(C.change(photos, new Set([id]), { paint })) })
}

// ---- the side with the settings
let drawnSide = ''
function side() {
  const p = lead(), hold = document.activeElement?.dataset?.key, edges = () => photos.find((x) => target().has(x.id) && fixable(x)), key = [chosen.size, photos.length, !!edges(), p.back, p.shape, out.type, tint, photos.some((x) => target().has(x.id) && x.back === 'clear')].join('|')
  $('who') && ($('who').textContent = W.who(chosen.size, photos.length))
  for (const k of ['light', 'contrast', 'warmth']) { const r = $(k); if (r) { r.value = p[k]; r.nextElementSibling.textContent = p[k] } }
  if (key === drawnSide) return
  drawnSide = key
  const pick = (title, all, on, act) => el('fieldset', {}, el('legend', {}, title), el('div', { className: 'pick' }, all.map(([k, w]) => button(w, () => act(k), { 'aria-pressed': on(k), 'data-key': title + k }))))
  const custom = !['keep', 'clear', '#ffffff'].includes(p.back), B = W.back, F = W.file
  const back = pick(B.title, [['keep', B.keep], ['clear', B.clear], ['#ffffff', B.white], ['tint', B.color]], (k) => (k === 'tint' ? custom : p.back === k), (k) => cut(k === 'tint' ? tint : k))
  if (custom) back.lastChild.append(el('input', { type: 'color', value: p.back, 'aria-label': B.color, 'data-key': 'tint', oninput: (e) => { tint = e.target.value; edit({ back: tint }, 'tint') } }))
  if (edges()) back.append(button(W.fix.open, () => brush(edges().id), { className: 'edges', 'data-key': 'fix' }))
  if (!helped) back.append(el('p', { className: 'note' }, B.first(MB)))
  const slide = (k) => el('label', { className: 'row' }, W.light[k], el('input', { type: 'range', id: k, min: -100, max: 100, value: p[k], 'data-key': k, oninput: (e) => edit({ [k]: +e.target.value }, k), ondblclick: () => edit({ [k]: 0 }) }), el('output', {}, p[k]))
  const list = (label, key2, all) => el('label', { className: 'line' }, label, el('select', { 'data-key': key2, onchange: (e) => { out = { ...out, [key2]: key2 === 'type' ? e.target.value : +e.target.value }; side() } }, all.map(([v, w]) => el('option', { value: v, selected: String(v) === String(out[key2]) }, w))))
  const acts = el('div', { className: 'acts' }, button(W.look, () => closer(lead().id)), button(W.turn.left, () => spin(-90)), button(W.turn.right, () => spin(90)), button(W.copy, () => { const ids = target(); change(photos.flatMap((x) => (ids.has(x.id) ? [x, C.again(x)] : [x]))) }), button(W.reset, () => edit({ rot: 0, shape: 'as', at: [0.5, 0.5], zoom: 1, light: 0, contrast: 0, warmth: 0, back: 'keep' })), button(W.remove, drop))
  $('side').replaceChildren(el('p', { id: 'who' }, W.who(chosen.size, photos.length)), acts, back,
    pick(W.shape.title, Object.keys(C.SHAPES).map((k) => [k, W.shape[k]]), (k) => p.shape === k, (k) => edit({ shape: k, at: [0.5, 0.5], zoom: 1 })),
    el('fieldset', {}, el('legend', {}, W.light.title), ['light', 'contrast', 'warmth'].map(slide)),
    el('fieldset', {}, el('legend', {}, F.title), list(F.type, 'type', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]), list(F.size, 'long', [[0, F.full], ...[4000, 3000, 2000, 1600, 1200, 800, 600].map((n) => [n, n + ' px'])]), list(F.most, 'most', [[0, F.any], [10e6, '10 MB'], [5e6, '5 MB'], [2e6, '2 MB'], [1e6, '1 MB'], [5e5, '500 KB'], [2e5, '200 KB'], [1e5, '100 KB']]),
      out.type === 'jpg' && photos.some((x) => target().has(x.id) && x.back === 'clear') && el('p', { className: 'note' }, F.png)))
  if (hold) $('side').querySelector(`[data-key="${hold}"]`)?.focus()
}
const spin = (by) => edit((p) => ({ rot: (p.rot + by + 360) % 360, at: [0.5, 0.5] }))

// ---- backgrounds
const MB = 9; let helped = false, cutting = false
async function cut(back) {
  if (back === 'keep') return edit({ back })
  if (cutting) return
  cutting = true
  const ids = target(), need = [...new Set(photos.filter((p) => ids.has(p.id)).map((p) => p.file))].filter((id) => !files.get(id).mask)
  try {
    for (const [i, id] of need.entries()) { const now = () => say(W.back.cutting(i + 1, need.length), false, true); now(); await findSubject(files.get(id), (step) => (step < 1 ? say(W.back.loading(Math.round(step * 100)), false, true) : now())); helped = true }
    say(''); drawnSide = ''; change(C.change(photos, ids, { back }))
  } catch (e) { console.error(e); say(W.back.failed, true) } finally { cutting = false }
}

// ---- one photo, large
function closer(id) {
  const d = $('near'), big = el('div', { className: 'big' }), strip = el('div', { className: 'strip' }), foot = el('div', { className: 'strip' }); let now = null, old = false, again = false
  const p = () => photos.find((x) => x.id === id), only = (set, kind) => change(C.change(photos, new Set([id]), set), kind && kind + id)
  d.replaceChildren(strip, big, foot); d.setAttribute('aria-label', p().name); d.onclose = () => { watch.disconnect(); focus = id; show(); card(id)?.focus() }
  const fit = (c) => { const r = big.getBoundingClientRect(), k = Math.min((r.width - 44) / c.width, (r.height - 44) / c.height); if (k > 0) { c.style.width = c.width * k + 'px'; c.style.height = c.height * k + 'px' } }
  const watch = new ResizeObserver(() => big.firstChild && fit(big.firstChild)); watch.observe(big) // a phone that is turned, a window that is pulled
  async function view() {
    if (now) { again = true; return }
    now = true
    try { do { again = false; const q = p(), c = await draw(q, files.get(q.file), { long: 1100, original: old }); if (q.back === 'clear' && !old) c.className = 'see'; fit(c); big.replaceChildren(c) } while (again) } finally { now = null }
    const q = p(), b = C.keep(q), t = C.turned(q); big.classList.toggle('can', b.w < t.w - 1 || b.h < t.h - 1); big.dataset.ready = '1'
  }
  const go = (by) => { const to = photos[photos.findIndex((x) => x.id === id) + by]; if (to) closer(to.id) }
  const i = photos.findIndex((x) => x.id === id), b = button(W.before, null, { id: 'before' }), was = (v) => { if (old !== v) { old = v; view() } }
  b.onpointerdown = () => was(true); b.onpointerup = b.onpointerleave = b.onblur = () => was(false); b.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); was(true) } }; b.onkeyup = () => was(false)
  strip.append(button(W.prev, () => go(-1), { disabled: i === 0 }), button(W.next, () => go(1), { disabled: i === photos.length - 1 }), b, ...(fixable(p()) ? [button(W.fix.open, () => brush(id, view))] : []), el('span', { className: 'gap' }), button(W.done, () => d.close(), { className: 'main', id: 'done' }))
  foot.append(el('label', {}, W.zoom, el('input', { type: 'range', min: 1, max: 4, step: 0.02, value: p().zoom, id: 'zoom', oninput: (e) => { only({ zoom: +e.target.value }, 'zoom'); view() } })), el('span', { className: 'note' }, W.drag))
  const drag = (dx, dy, kind) => { const q = p(), k = C.keep(q), t = C.turned(q), c = big.firstChild.getBoundingClientRect(), f = k.w / c.width; only({ at: [(k.x + k.w / 2 - dx * f) / t.w, (k.y + k.h / 2 - dy * f) / t.h] }, kind); view() }
  let from = null, n = 0
  big.onpointerdown = (e) => { if (e.target.tagName !== 'CANVAS') return; from = [e.clientX, e.clientY]; n++; big.setPointerCapture(e.pointerId) }
  big.onpointermove = (e) => { if (!from) return; drag(e.clientX - from[0], e.clientY - from[1], 'drag' + n); from = [e.clientX, e.clientY] }
  big.onpointerup = big.onpointercancel = () => { from = null }
  d.onkeydown = (e) => { const by = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key]; if (by && e.target.id !== 'zoom') { e.preventDefault(); drag(...by, 'keys') } }
  view(); if (!d.open) d.showModal()
}

// ---- in and out
async function add(list) {
  const fresh = [], wrong = [], less = []
  for (const f of list) { say(W.reading(f.name), false, true); try { const got = await openFile(f), id = 'x' + ++fileNo; files.set(id, got); fresh.push(C.photo(id, f.name, got.w, got.h)); if (got.less) less.push(W.less(f.name, got.w, got.h)) } catch (e) { wrong.push(W[e.why ?? 'broken'](f.name)) } }
  if (fresh.length) change([...photos, ...fresh])
  say([...wrong, ...less].join(' '), wrong.length > 0)
}
let working = false
async function save() {
  if (working || !photos.length) return
  working = true
  const list = photos.filter((p) => target().has(p.id)), names = C.names(list, out.type, W.file.name), done = []
  try {
    for (const [i, p] of list.entries()) { say(W.making(i + 1, list.length), false, true); done.push({ name: names[i], blob: await make(p, files.get(p.file), out) }) }
    const one = done.length === 1, blob = one ? done[0].blob : zip(await Promise.all(done.map(async (d) => ({ name: d.name, bytes: new Uint8Array(await d.blob.arrayBuffer()) })))), name = one ? names[0] : W.file.zip + '.zip'
    const got = await give(blob, name)
    if (got) { say(W.saved(got, size(blob.size)) + '. ' + W.hidden); mark(false) } else say('')
  } catch (e) { console.error(e); say(W.failed, true) } finally { working = false }
}
const choose = () => $('files').click()
$('choose').onclick = choose; $('files').onchange = (e) => { add([...e.target.files]); e.target.value = '' }
$('tools').append(button(W.add, choose), button(W.undo, () => put(history.undo()), { id: 'undo', className: 'wide' }), button(W.redo, () => put(history.redo()), { id: 'redo', className: 'wide' }), button(W.every, () => { chosen = new Set(chosen.size === photos.length ? [] : photos.map((p) => p.id)); show() }, { className: 'wide' }), el('span', { className: 'gap' }), button('', save, { className: 'main', id: 'save' }))
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.toggle('over', [...e.dataTransfer.types].includes('Files')) })
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over') })
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('over'); add([...e.dataTransfer.files]) })
addEventListener('paste', (e) => { if (e.clipboardData?.files.length) add([...e.clipboardData.files]) })
addEventListener('beforeunload', (e) => { if (dirty && photos.length) e.preventDefault() })
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(new URL('./sw.js', import.meta.url)).catch(() => {})
if ('launchQueue' in window) launchQueue.setConsumer(async (l) => { if (l.files?.length) add(await Promise.all(l.files.map((f) => f.getFile()))) })
// The list of languages closes with a click beside it or with Escape
const list = $('langs').querySelector('details')
addEventListener('click', (e) => { if (!list.contains(e.target)) list.open = false })
list.addEventListener('keydown', (e) => { if (e.key === 'Escape' && list.open) { list.open = false; list.querySelector('summary').focus() } })
// The installed app has no address bar: it opens in the language chosen last, the first time in the computer's, if we have it.
if (installed) {
  const others = [...$('langs').querySelectorAll('a')]
  for (const a of others) a.addEventListener('click', () => localStorage.setItem('lang', a.lang))
  const want = localStorage.getItem('lang') ?? navigator.language.split('-')[0], to = others.find((a) => a.lang === want)
  if (to) location.replace(to.href)
}
show()
if (document.getElementById('get')) document.getElementById('get').hidden = !forComputer // the installed app has no such link
