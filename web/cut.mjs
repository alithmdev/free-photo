// Runs in the background: finds the subject of a photo with a small model, on this device.
import * as ort from './vendor/ort/ort.wasm.min.mjs'
import { MODEL } from './model.mjs'
ort.env.wasm.wasmPaths = new URL('./vendor/ort/', import.meta.url).href
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2))) : 1
ort.env.logLevel = 'error'
let ready

async function load(tell) {
  const store = await caches.open('free-photo helper').catch(() => null), address = new URL(MODEL.file, import.meta.url).href // kept apart from the app, so an update doesn't load it again
  let bytes = await (await store?.match(address))?.arrayBuffer()
  if (!bytes) {
    const res = await fetch(address); if (!res.ok) throw new Error('model ' + res.status)
    const reader = res.body.getReader(), parts = []; let got = 0
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; tell(Math.min(0.99, got / MODEL.bytes)) }
    if (got !== MODEL.bytes) throw new Error('model is not complete')
    const blob = new Blob(parts); bytes = await blob.arrayBuffer(); await store?.put(address, new Response(blob)).catch(() => {})
  }
  tell(1)
  return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
}

addEventListener('message', async ({ data: { id, rgba, n } }) => {
  try {
    ready ??= load((step) => postMessage({ id, step }))
    const s = await ready.catch((e) => { ready = null; throw e }), m = MODEL.size, f = new Float32Array(3 * m * m), k = n / m
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = (Math.floor((y + 0.5) * k) * n + Math.floor((x + 0.5) * k)) * 4; for (let c = 0; c < 3; c++) f[c * m * m + y * m + x] = (rgba[i + c] / 255 - MODEL.mean[c]) / MODEL.std[c] }
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, m, m]) }), mask = Float32Array.from(r[s.outputNames[0]].data)
    postMessage({ id, mask, n: m, stretch: MODEL.stretch }, [mask.buffer])
  } catch (e) { postMessage({ id, error: String(e?.message ?? e) }) }
})
