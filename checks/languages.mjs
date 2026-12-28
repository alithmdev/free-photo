// Opens both languages many times and goes from one to the other, to be sure the page never gets stuck: EDGE=<edge.mjs> node checks/languages.mjs [times]
import { pathToFileURL } from 'node:url'
import { serve } from '../serve.mjs'
const { edge, sleep } = await import(pathToFileURL(process.env.EDGE)), times = +(process.argv[2] ?? 20), server = await serve(0), at = `http://localhost:${server.address().port}/`
const b = await edge(process.platform === 'linux' ? ['--no-sandbox'] : []), took = [], stuck = []
const ready = async (p, where, lang) => { const t = Date.now(); while (Date.now() - t < 30000) { if (await p.js(`location.pathname==='${where}'&&document.documentElement.lang==='${lang}'&&!!document.getElementById('tools')?.children.length`).catch(() => false)) return took.push(Date.now() - t); await sleep(20) } stuck.push(`${where} ` + (await p.js(`document.readyState+' '+performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()).join(' ')`).catch((e) => e.message))) }
for (let i = 0; i < times; i++) { const p = await b.page(1280, 800, { awake: true }), es = i % 2; await p.send('Page.navigate', { url: at + (es ? 'es/' : '') }); for (const k of [es, 1 - es, es]) { await ready(p, k ? '/es/' : '/', k ? 'es' : 'en'); await p.js(`document.querySelector('#langs a').click()`).catch(() => {}) } await p.close() }
took.sort((a, b) => a - b); console.log(`${took.length} of ${times * 3} pages were ready, half of them in ${took[took.length >> 1]} ms, the slowest in ${took.at(-1)} ms`); for (const s of stuck) console.log('FAIL stuck:', s); for (const e of b.errors) console.log('FAIL', e)
if (stuck.length || b.errors.length) process.exitCode = 1; b.close(); server.close(); server.closeAllConnections()
