// Starts the check build of the installed app, lets it go through itself (desktop/check.js) and looks at what it saved. node checks/desktop.mjs <program>. On GitHub's machines, for Windows, Mac and Linux.
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'
const say = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL ') + t); if (!ok) process.exitCode = 1 }, dir = path.resolve('out/desktop'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
const app = spawn(path.resolve(process.argv[2]), { env: { ...process.env, CHECK_DIR: dir }, stdio: 'inherit' }), at = path.join(dir, 'report.json'); let gone = false; app.on('exit', (c) => { gone = true; console.log('the app ended', c) })
for (let i = 0; i < 1500 && !fs.existsSync(at) && !gone; i++) await sleep(100); await sleep(1200)
const shot = path.resolve(`out/desktop-${process.platform}.png`); if (process.platform === 'darwin') spawnSync('screencapture', ['-x', shot]); else if (process.platform === 'linux') spawnSync('import', ['-window', 'root', shot]); else spawnSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${shot}')`])
app.kill(); if (!fs.existsSync(at)) { say(false, 'the app never said how it went'); process.exit(1) }
const r = JSON.parse(fs.readFileSync(at, 'utf8')); console.log(JSON.stringify(r, null, 1)); say(r.done === true, 'it went all the way through' + (r.failed ? ', no: ' + r.failed : '')); say(!r.errors.length, 'no errors'); 
for (const l of ['es', 'pt', 'de']) {
  const words = (await import(`../web/words.${l}.mjs`)).default, title = fs.readFileSync(new URL(`../web/${l}/index.html`, import.meta.url), 'utf8').match(/<h1>(.*?)<\/h1>/)[1], got = r.languages?.[l]
  say(got?.title === title && got?.button === words.add, `it speaks ${l}: ${got?.title}, ${got?.button}`)
}
const files = fs.readdirSync(dir).filter((f) => f !== 'report.json'), read = (f) => fs.readFileSync(path.join(dir, f)); console.log('     ' + files.map((f) => `${f} ${read(f).length}`).join(', '))
say(files.length === 2 && files.some((f) => f.endsWith('.zip')), 'one photo and a zip are saved'); say(files.every((f) => read(f).length > 5000), 'and something is in them')
process.exit()
