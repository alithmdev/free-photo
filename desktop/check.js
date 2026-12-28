// Only in the check build (see Cargo.toml): goes through the app like a person would, saves every kind of file and writes down what happened.
addEventListener('load', async () => {
  const report = { errors: [], agent: navigator.userAgent, alone: crossOriginIsolated, step: 'start' }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)]
  const until = async (f, what, most = 20000) => { report.step = what; for (const t = Date.now(); Date.now() - t < most;) { if (f()) return true; await wait(80) } throw Error('waited too long for ' + what) }
  const put = (r) => window.__TAURI_INTERNALS__.invoke('save_file', new TextEncoder().encode(JSON.stringify(r, null, 1)), { headers: { name: 'report.json' } })
  addEventListener('error', (e) => report.errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => report.errors.push('promise: ' + (e.reason?.message ?? e.reason)))
  addEventListener('securitypolicyviolation', (e) => report.errors.push(`rules: ${e.violatedDirective} ${e.blockedURI}`)); const error = console.error; console.error = (...a) => { report.errors.push(a.map((x) => x?.message ?? x).join(' ')); error(...a) }
  const press = (text) => { const b = all('button').filter((b) => b.textContent === text && b.offsetParent).at(-1); if (!b) throw Error('no button ' + text); b.click() }
  const type = (e, text) => { e = typeof e === 'string' ? $(e) : e; e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }
  const said = () => $('#said').textContent
  const picture = (name, w, h, seed) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = seed; x.fillRect(0, 0, w, h); x.fillStyle = '#d8632b'; x.beginPath(); x.arc(w / 2, h / 2, h / 3.4, 0, 7); x.fill(); x.fillStyle = '#2b1a10'; x.beginPath(); x.arc(w / 2 - h / 9, h / 2 - h / 12, h / 30, 0, 7); x.arc(w / 2 + h / 9, h / 2 - h / 12, h / 30, 0, 7); x.fill(); x.font = `${h / 16}px serif`; x.fillText(name, 20, h - 24); c.toBlob((b) => ok(new File([b], name, { type: b.type })), /png$/.test(name) ? 'image/png' : 'image/jpeg', 0.9) })
  const hand = (sel, files) => { const t = new DataTransfer(); for (const f of files) t.items.add(f); const i = $(sel); i.files = t.files; i.dispatchEvent(new Event('change', { bubbles: true })) }
  try {
    // first through every other language and back to English, the way a person does it
    const lang = document.documentElement.lang, seen = JSON.parse(sessionStorage.getItem('seen') ?? '{}'), next = ['es', 'pt', 'de'].find((l) => l !== lang && !seen[l]) ?? 'en'
    await until(() => $('#tools').children.length, 'the app in ' + lang)
    if (lang !== 'en') { seen[lang] = { title: $('h1').textContent, button: $('#tools button').textContent, errors: report.errors }; sessionStorage.setItem('seen', JSON.stringify(seen)) }
    if (next !== lang) { $(`#langs a[lang=${next}]`).click(); setTimeout(() => { report.failed = `the page in ${next} did not open`; put(report) }, 20000); return }
    report.languages = seen; for (const l of Object.values(seen)) report.errors.push(...l.errors); if (Object.keys(seen).length !== 3) throw Error('not every language was seen')
    hand('#files', [await picture('one.jpg', 1200, 900, '#9db8c9'), await picture('two.png', 900, 900, '#e6dcc0')]); await until(() => all('#sheet li canvas').length === 2, 'two photos')
    let t = Date.now(); press('Take away'); await until(() => all('.pic .see').length === 2, 'both backgrounds away', 90000); report.cut = Date.now() - t; await wait(500)
    $('#save').click(); await until(() => /zip is ready/.test(said()), 'the zip'); report.said = [said()]
    all('#sheet li')[0].click(); await wait(300); $('#save').click(); await until(() => /(jpg|png) is ready/.test(said()), 'one photo'); report.said.push(said())
    report.done = true; await put(report)
  } catch (e) { report.failed = `${report.step}: ${e.message}`; await put(report) }
})
