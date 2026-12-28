// The page for the installed app: the same files as in ../web, without what only a website needs. node prepare.mjs
import fs from 'node:fs'
const from = new URL('../web/', import.meta.url), to = new URL('./web/', import.meta.url)
fs.rmSync(to, { recursive: true, force: true }); fs.cpSync(from, to, { recursive: true }); for (const f of ['sw.js', 'app.webmanifest', 'link.jpg']) fs.rmSync(new URL(f, to))
const page = new URL('index.html', to), html = fs.readFileSync(page, 'utf8').split('\n').filter((l) => !/^<(?:meta http-equiv="Content-Security-Policy"|link rel="(?:canonical|manifest|apple-touch-icon)"|meta (?:property="og:|name="twitter:))/.test(l)).join('\n').replace(/ <a id="get"[^>]*>[^<]*<\/a>/, '') // the rules for the window are in tauri.conf.json
if (/https?:/.test(html)) throw Error('an address is left in the page'); fs.writeFileSync(page, html); console.log('ready', fs.readdirSync(to, { recursive: true }).length, 'files')
