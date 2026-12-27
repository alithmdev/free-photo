// Opens the published app, cuts the internet, and uses it: EDGE=<edge.mjs> FIXTURES=<folder> node checks/live.mjs [address]
import path from 'node:path'; import { pathToFileURL } from 'node:url'
const { edge, given, catchFiles } = await import(pathToFileURL(process.env.EDGE)), at = process.argv[2] ?? 'https://alithmdev.github.io/free-photo/', b = await edge([])
const ok = (n, y, more = '') => { console.log((y ? 'ok   ' : 'FAIL ') + n + (y ? '' : ' ' + more)); if (!y) process.exitCode = 1 }
const press = (p, t) => p.js(`[...document.querySelectorAll('#side button, #tools button')].find(b=>b.textContent==='${t}').click()`)
const put = async (p, ...f) => { const { root } = await p.send('DOM.getDocument'), { nodeId } = await p.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#files' }); await p.send('DOM.setFileInputFiles', { nodeId, files: f.map((x) => path.resolve(process.env.FIXTURES, x)) }) }
try {
  const p = await b.page(1200, 800, { awake: true }); await catchFiles(p); await p.open(at); await p.until(`navigator.serviceWorker.controller`, 30000); await p.open(at); await p.until(`document.getElementById('tools')?.children.length`)
  ok('may use more than one core', await p.js('crossOriginIsolated')); await put(p, 'coffee.png'); await p.until(`document.querySelector('#sheet canvas')`); let t = Date.now(); await press(p, 'Take away'); await p.until(`document.querySelector('.see')`, 240000); console.log('     first photo with loading: ' + (Date.now() - t) / 1000 + ' s')
  await p.send('Network.enable'); await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
  await p.open(at); await p.until(`document.getElementById('tools')?.children.length`); ok('opens without internet', (await p.js(`navigator.onLine`)) === false)
  await put(p, 'example.heic', 'chelsea.png'); await p.until(`document.querySelectorAll('#sheet canvas').length===2`, 20000); t = Date.now(); await press(p, 'Take away'); await p.until(`document.querySelectorAll('.see').length===2`, 30000); ok('cuts out without internet', true); console.log('     two photos: ' + (Date.now() - t) / 1000 + ' s')
  await press(p, 'Save 2 photos'); const f = await given(p, '.zip'); ok('saves without internet', f.bytes.length > 1e5, f.bytes.length)
} catch (e) { ok('ran to the end', false, e.message + ' ' + b.errors.join(' | ')) } finally { b.close() }
