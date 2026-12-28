// Keeps the app on the device, so it opens without internet. VERSION is raised with every release.
const VERSION = 'free-photo 0.4.0', HELPER = 'free-photo helper' // the two files that find subjects, stored by cut.mjs
const FILES = ['./', 'style.css', 'app.mjs', 'give.mjs', 'core.mjs', 'look.mjs', 'mask.mjs', 'paint.mjs', 'brush.mjs', 'cut.mjs', 'model.mjs', 'vendor/ort/ort.wasm.min.mjs', 'vendor/ort/ort-wasm-simd-threaded.mjs', 'jpeg.mjs', 'heic.mjs', 'color.mjs', 'zip.mjs', 'words.mjs', 'lang.mjs', 'es/', 'words.es.mjs', 'es/app.webmanifest', 'pt/', 'words.pt.mjs', 'pt/app.webmanifest', 'de/', 'words.de.mjs', 'de/app.webmanifest', 'icon.svg', 'icon-192.png', 'app.webmanifest', 'vendor/heif/libheif-bundle.mjs']
addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('free-photo ') && k !== VERSION && k !== HELPER).map((k) => caches.delete(k)))).then(() => clients.claim())))
// With these two headers the browser lets the app use more than one processor core. GitHub Pages can't send them, so they are added here.
const alone = (r) => { if (!r.body || r.type === 'opaque' || r.redirected) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }) }
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(registration.scope)) return
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const kept = await c.match(e.request, { ignoreSearch: true })
    if (kept) return alone(kept)
    const got = await fetch(e.request)
    return alone(got)
  }))
})
