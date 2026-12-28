// Drives the real app in a hidden browser: EDGE=<edge.mjs> FIXTURES=<folder> SHOTS=<folder> node checks/app.mjs [cut]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'
import { serve } from '../serve.mjs'
const { edge, sleep, catchFiles, given } = await import(pathToFileURL(process.env.EDGE)), F = process.env.FIXTURES, S = process.env.SHOTS, cut = process.argv[2] === 'cut'
const ok = (name, yes, more = '') => { console.log((yes ? 'ok   ' : 'FAIL ') + name + (yes ? '' : ' ' + more)); if (!yes) process.exitCode = 1 }
// ---- the brush: what the checks of it share
const png = async (p) => { await p.js(`window.given.length=0;document.getElementById('save').click()`); return given(p, '.png') }
// the dots of a picture, kept in the page under a name
const dots = (p, name, bytes) => p.js(`(async()=>{const u=Uint8Array.from(atob('${Buffer.from(bytes).toString('base64')}'),c=>c.charCodeAt(0)),m=await createImageBitmap(new Blob([u])),c=new OffscreenCanvas(m.width,m.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0);(window.kept??={}).${name}=x.getImageData(0,0,m.width,m.height);return m.width+'x'+m.height})()`)
const open = async (p) => { await press(p, 'Fix the edges'); await p.until(`document.querySelector('.stage')?.dataset.ready`, 30000); await sleep(100) }
const done = async (p) => { await p.js(`document.getElementById('brush-done').click()`); await p.until(`!document.getElementById('fix').open&&!document.querySelector('.stage')`) }
// where a dot of the photo is on the screen right now
const where = async (p) => { const [k, left, top, x, y] = await p.js(`(()=>{const s=document.querySelector('.stage'),r=s.getBoundingClientRect();return [...s.dataset.view.split(',').map(Number),r.left,r.top]})()`); return { k, at: ([u, v]) => ({ x: x + left + u * k, y: y + top + v * k }) } }
const between = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
const walk = (way) => way.slice(1).flatMap((to, i) => between(way[i], to).slice(i ? 1 : 0))
async function mouse(p, way, v) {
  const all = walk(way).map(v.at), go = (type, at) => p.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 })
  await go('mousePressed', all[0]); for (const at of all.slice(1)) await go('mouseMoved', at); await go('mouseReleased', all.at(-1)); await sleep(80)
}
const touch = (p, type, ...points) => p.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((q, id) => ({ ...q, id })) })
async function finger(p, way, v) { const all = walk(way).map(v.at); await touch(p, 'touchStart', all[0]); for (const at of all.slice(1)) await touch(p, 'touchMove', at); await touch(p, 'touchEnd'); await sleep(80) }
async function pinch(p) {
  const c = await p.js(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`), two = (d) => [{ x: c[0] - d, y: c[1] }, { x: c[0] + d, y: c[1] }]
  await touch(p, 'touchStart', two(30)[0]); await touch(p, 'touchStart', ...two(30)); for (let d = 40; d <= 90; d += 10) await touch(p, 'touchMove', ...two(d)); await touch(p, 'touchEnd'); await sleep(150)
}
const tool = (p, text) => p.js(`[...document.querySelectorAll('#fix .pick button')].find(b=>b.textContent==='${text}').click()`)
const undone = async (p) => { let n = 0; while (!(await p.js(`document.getElementById('brush-undo').disabled`))) { await p.js(`document.getElementById('brush-undo').click()`); n++ } for (let i = 0; i < n; i++) await p.js(`document.getElementById('brush-redo').click()`); await sleep(100); return n }
// compares two kept pictures, near the strokes and away from them. strokes: [from, to, brought back]
const compare = (p, got, strokes, r) => p.js(`(()=>{const G=kept.${got},B=kept.before,O=kept.orig,S=${JSON.stringify(strokes)},r=${r},far=(x,y,[a,b])=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)},out={back:0,backWrong:0,away:0,awayWrong:0,rest:0,restWrong:0,wasThere:0,wasGone:0};
  for(let y=0;y<G.height;y++)for(let x=0;x<G.width;x++){const i=(y*G.width+x)*4,d=S.map(s=>far(x+.5,y+.5,s)),core=d.findIndex(v=>v<r*.55);if(core>=0){if(S[core][2]){out.back++;if(B.data[i+3]<10)out.wasGone++;if(G.data[i+3]!==255||G.data[i]!==O.data[i]||G.data[i+1]!==O.data[i+1]||G.data[i+2]!==O.data[i+2])out.backWrong++}else{out.away++;if(B.data[i+3]>245)out.wasThere++;if(G.data[i+3]!==0)out.awayWrong++}}else if(d.every(v=>v>r+2)){out.rest++;if([0,1,2,3].some(c=>G.data[i+c]!==B.data[i+c]))out.restWrong++}}return out})()`)
const server = await serve(0), at = 'http://localhost:' + server.address().port + '/', b = await edge([])
const put = async (p, ...f) => { const { root } = await p.send('DOM.getDocument'), { nodeId } = await p.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#files' }); await p.send('DOM.setFileInputFiles', { nodeId, files: f.map((x) => path.resolve(F, x)) }) }
const press = (p, text) => p.js(`(()=>{const b=[...document.querySelectorAll('dialog[open] button, #tools button, #side button')].filter(b=>b.textContent===${JSON.stringify(text)}&&b.offsetParent)[0]; if(!b)throw Error('no button '+${JSON.stringify(text)}); b.click()})()`)
const slide = (p, id, v) => p.js(`(()=>{const r=document.getElementById('${id}');r.value=${v};r.dispatchEvent(new Event('input'))})()`)
const pics = (n) => `document.querySelectorAll('#sheet li canvas').length===${n}`
const jpegSize = (u) => { for (let i = 2; i < u.length;) { const t = u[i + 1], l = (u[i + 2] << 8) | u[i + 3]; if (t >= 0xc0 && t <= 0xc3) return [(u[i + 7] << 8) | u[i + 8], (u[i + 5] << 8) | u[i + 6]]; i += 2 + l } }
try {
  const p = await b.page(1360, 850, { awake: true }); await catchFiles(p); await p.open(at); await p.until(`document.getElementById('tools').children.length`); if (!cut) await p.shot(S + '/start.jpg')
  if (cut) {
    await put(p, 'astronaut.png', 'chelsea.png', 'coffee.png', 'rocket.jpg'); await p.until(pics(4), 15000); await press(p, 'Take away'); const t = Date.now(); await p.until(`document.querySelectorAll('.pic .see').length===4`, 60000); console.log('     four photos cut out in ' + (Date.now() - t) / 1000 + ' s'); await sleep(300); await p.shot(S + '/cut.jpg')
    await p.js(`document.querySelectorAll('#sheet li')[0].click()`); await press(p, 'White'); await p.js(`document.querySelectorAll('#sheet li')[0].click();document.querySelectorAll('#sheet li')[1].click()`); await press(p, 'Color'); await sleep(500); await p.shot(S + '/cut2.jpg')
    await press(p, 'Look closer'); await p.until(`document.querySelector('.big')?.dataset.ready`); await p.shot(S + '/cut-near.jpg'); await press(p, 'Done'); await press(p, 'Save photo'); const f = await given(p, '.jpg'); fs.writeFileSync(S + '/cat.jpg', f.bytes)
  } else {
    await put(p, 'example.heic', 'phone photo.jpg', 'clear.png', 'chelsea.png', 'coffee.png', 'astronaut.png'); await p.until(pics(6), 20000); await sleep(150); await p.shot(S + '/sheet.jpg')
    await put(p, 'broken.pdf'); await p.until(`document.getElementById('said').className==='bad'`); ok('a file that is no photo is named', /broken.pdf isn't a photo/.test(await p.js(`document.getElementById('said').textContent`)))
    await p.js(`document.querySelectorAll('#sheet li')[1].click();document.querySelectorAll('#sheet li')[3].click()`); await press(p, 'Square'); await slide(p, 'light', 30); await slide(p, 'light', 45); await slide(p, 'warmth', 40); await press(p, 'Turn right'); await sleep(500); await p.shot(S + '/chosen.jpg')
    ok('only the chosen ones changed', await p.js(`(()=>{const c=[...document.querySelectorAll('#sheet canvas')].map(c=>c.width===c.height);return c[1]&&c[3]&&!c[0]&&!c[2]})()`))
    const look = () => p.js(`[...document.querySelectorAll('#sheet li')].map(l=>l.dataset.look).join()`), now = await look(); for (let i = 0; i < 4; i++) await p.js(`document.getElementById('undo').click()`); await sleep(400); const back = await look(); ok('undo takes four steps back, a slider is one', !back.includes('square') && await p.js(`document.getElementById('undo').disabled`) === false); for (let i = 0; i < 4; i++) await p.js(`document.getElementById('redo').click()`); await sleep(400); ok('redo brings it back', (await look()) === now)
    await press(p, 'Look closer'); await p.until(`document.querySelector('.big')?.dataset.ready`); await slide(p, 'zoom', 1.8); await sleep(300); await p.shot(S + '/near.jpg'); await press(p, 'Done'); await press(p, 'Save 2 photos'); const z = await given(p, '.zip'); fs.writeFileSync(S + '/two.zip', z.bytes); ok('hidden notes are gone', !Buffer.from(z.bytes).includes('GPS 32')); console.log('     ' + z.name + ' ' + z.bytes.length)
    await p.js(`document.querySelectorAll('#sheet li')[1].click();document.querySelectorAll('#sheet li')[3].click();document.querySelectorAll('#sheet li')[0].click();for(const [k,v] of [['long','800'],['most','100000']]){const s=document.querySelector('select[data-key='+k+']');s.value=v;s.dispatchEvent(new Event('change'))}`); await press(p, 'Save photo'); const h = await given(p, '.jpg'), wh = jpegSize(h.bytes); fs.writeFileSync(S + '/from-heic.jpg', h.bytes); ok('HEIC to JPG, 800 px, under 100 KB', h.bytes.length <= 1e5 && Math.max(...wh) === 800 && h.name === 'example.jpg', [h.name, h.bytes.length, wh]); console.log('     ' + h.bytes.length + ' bytes, ' + wh)
    // ---- the brush on the computer: mouse, fingers, zoom, undo, then other backgrounds and saving
    await press(p, 'Choose all'); await press(p, 'Remove')
    await put(p, 'astronaut.png'); await p.until(pics(1), 15000)
    await p.js(`for(const [k,v] of [['type','png'],['long','0'],['most','0']]){const s=document.querySelector('select[data-key='+k+']');s.value=v;s.dispatchEvent(new Event('change'))}`)
    ok('no brush while the background is there', await p.js(`![...document.querySelectorAll('#side button')].some(b=>b.textContent==='Fix the edges')`))
    await press(p, 'Take away'); await p.until(`document.querySelector('.pic .see')`, 60000); await sleep(300)
    await dots(p, 'orig', fs.readFileSync(path.resolve(F, 'astronaut.png'))); const before = await png(p); await dots(p, 'before', before.bytes)
    await open(p); let v = await where(p); const r = 20 / v.k
    ok('brush: the buttons have names', await p.js(`[...document.querySelectorAll('#fix button, #fix input')].every(n=>n.getAttribute('aria-label')||n.textContent||n.closest('label')?.textContent)`))
    const strokes = [[[420, 120], [460, 120], true], [[150, 330], [200, 330], false], [[50, 60], [100, 60], true], [[300, 430], [340, 440], false]]
    await mouse(p, [strokes[0][0], [580, 120], strokes[0][1]], v); strokes.push([[420, 120], [580, 120], true]) // out of the picture and back
    await tool(p, 'Take away'); await mouse(p, strokes[1].slice(0, 2), v)
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await tool(p, 'Bring back'); await finger(p, strokes[2].slice(0, 2), v)
    await tool(p, 'Take away'); await finger(p, strokes[3].slice(0, 2), v)
    await p.shot(S + '/brush-computer.jpg')
    ok('brush: four strokes, four steps of undo', (await undone(p)) === 4)
    await pinch(p); const wide = v.k; v = await where(p); ok('brush: two fingers zoom', v.k > wide * 2, [wide, v.k])
    ok('brush: the two fingers painted nothing', (await undone(p)) === 4)
    const seen = (q) => p.js(`(()=>{const c=document.querySelector('.stage canvas'),r=c.getBoundingClientRect();return [...c.getContext('2d').getImageData(Math.round((${q.x}-r.left)*c.width/r.width),Math.round((${q.y}-r.top)*c.height/r.height),1,1).data].join()})()`)
    const mid = [256, 256], was = await seen(v.at(mid)); await finger(p, [[240, 256], [272, 256]], v); const painted = await seen(v.at(mid)); await p.js(`document.getElementById('brush-undo').focus()`)
    for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' && { text: '\r' }) })
    await sleep(100); ok('brush: painting shows, undo by keyboard takes it back', painted !== was && (await seen(v.at(mid))) === was, [was, painted])
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', modifiers: 2, key: 'y', code: 'KeyY', windowsVirtualKeyCode: 89 }); await sleep(100); ok('brush: Ctrl+Y brings it back', (await seen(v.at(mid))) === painted)
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(100); ok('brush: Ctrl+Z takes it back', (await seen(v.at(mid))) === was)
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    let k = v.k; await p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...v.at(mid), deltaX: 0, deltaY: 300 }); await sleep(150); v = await where(p); ok('brush: the wheel zooms', v.k < k, [k, v.k])
    k = v.k; await p.js(`document.getElementById('zoom-in').click()`); await sleep(100); v = await where(p); ok('brush: + zooms in', v.k > k); await p.js(`document.getElementById('zoom-out').click();document.getElementById('zoom-out').click()`); await sleep(100); v = await where(p); ok('brush: - zooms out', v.k < k)
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...v.at(mid) }); ok('brush: a ring shows the brush under the mouse', await p.js(`(()=>{const r=document.querySelector('.ring');return !r.hidden&&r.offsetWidth===40})()`))
    await done(p)
    await press(p, 'White'); await sleep(300); const white = await png(p); await dots(p, 'white', white.bytes)
    ok('brush: white background keeps the painting', await p.js(`(()=>{const at=(x,y)=>[...kept.white.data.slice((y*512+x)*4,(y*512+x)*4+4)].join(),o=(x,y)=>[...kept.orig.data.slice((y*512+x)*4,(y*512+x)*4+4)].join();return at(175,330)==='255,255,255,255'&&at(440,120)===o(440,120)&&at(75,60)===o(75,60)})()`))
    await press(p, 'Take away'); await sleep(300); const after = await png(p); await dots(p, 'after', after.bytes); fs.writeFileSync(S + '/brush-painted.png', after.bytes)
    const c = await compare(p, 'after', strokes, r)
    ok('brush: brought back parts are the photo as it was', c.back > 300 && c.wasGone > 100 && c.backWrong === 0, JSON.stringify(c))
    ok('brush: taken away parts are gone', c.away > 300 && c.wasThere > 300 && c.awayWrong === 0, JSON.stringify(c))
    ok('brush: everything else is as before, to the dot', c.rest > 200000 && c.restWrong === 0, JSON.stringify(c))
    const same = async (name) => p.js(`kept.${name}.data.every((v,i)=>v===kept.after.data[i])`)
    await press(p, 'Back to the original'); await press(p, 'Take away'); await sleep(300); await dots(p, 'again', (await png(p)).bytes); ok('brush: "Back to the original" does not throw the painting away', await same('again'))
    for (let i = 0; i < 5; i++) await p.js(`document.getElementById('undo').click()`); await sleep(300); await dots(p, 'main', (await png(p)).bytes)
    ok('brush: the Undo of the app takes the whole painting back', await p.js(`kept.main.data.every((v,i)=>v===kept.before.data[i])`))
    for (let i = 0; i < 5; i++) await p.js(`document.getElementById('redo').click()`); await sleep(300); await dots(p, 'redone', (await png(p)).bytes); ok('brush: and Redo brings it back', await same('redone'))
    for (let i = 0; i < 5; i++) await p.js(`document.getElementById('undo').click()`); await sleep(300)
    // a real repair: a piece of the flag behind her was left standing
    await open(p); v = await where(p); await tool(p, 'Take away'); await p.js(`const w=document.getElementById('width');w.value=56;w.dispatchEvent(new Event('input'))`)
    await mouse(p, [[2, 215], [18, 260], [6, 320], [-6, 380], [-6, 440], [0, 515]], v); await mouse(p, [[14, 235], [22, 285], [2, 345]], v); await done(p); await sleep(300)
    await dots(p, 'fixed', (await png(p)).bytes)
    const pair = await p.js(`(async()=>{const w=512,c=new OffscreenCanvas(w*2+24,w+40),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#15191c';x.font='22px sans-serif';let n=0;for(const [t,d] of [['Before',kept.before],['After the brush',kept.fixed]]){const ox=n++*(w+24);x.fillText(t,ox+4,27);for(let j=0;j<w;j+=16)for(let i=0;i<w;i+=16){x.fillStyle=(i+j)/16%2?'#cfd4d8':'#fff';x.fillRect(ox+i,40+j,16,16)}const o=new OffscreenCanvas(w,w);o.getContext('2d').putImageData(d,0,0);x.drawImage(o,ox,40);x.fillStyle='#15191c'}const b=await c.convertToBlob({type:'image/jpeg',quality:.92}),u=new Uint8Array(await b.arrayBuffer());let s='';for(const v of u)s+=String.fromCharCode(v);return btoa(s)})()`)
    fs.writeFileSync(S + '/brush-before-after.jpg', Buffer.from(pair, 'base64'))
    // a turned photo: the brush paints where the pointer is, and the paint turns along with the photo
    await press(p, 'Choose all'); await press(p, 'Remove'); await put(p, 'coffee.png'); await p.until(pics(1), 15000); await press(p, 'Take away'); await p.until(`document.querySelector('.pic .see')`, 60000)
    const turned = (rot, [x, y]) => [[x, y], [400 - y, x], [600 - x, 400 - y], [y, 600 - x]][rot], spots = [[330, 180], [260, 200], [300, 250]], alpha = ([u, v]) => p.js(`kept.turn.data[(${v}*kept.turn.width+${u})*4+3]`)
    for (let rot = 1; rot <= 3; rot++) {
      await press(p, 'Turn right'); await sleep(200); await open(p); v = await where(p); await tool(p, 'Take away'); const [u, w] = turned(rot, spots[rot - 1]), dot = () => p.js(`(()=>{const c=document.querySelector('.stage canvas'),r=c.getBoundingClientRect();return [...c.getContext('2d').getImageData(Math.round((${v.at([u, w]).x}-r.left)*c.width/r.width),Math.round((${v.at([u, w]).y}-r.top)*c.height/r.height),1,1).data].join()})()`)
      const was = await dot(); await mouse(p, [[u - 3, w], [u + 3, w]], v); const shown = (await dot()) !== was; await done(p); await dots(p, 'turn', (await png(p)).bytes)
      const gone = []; for (let i = 0; i < rot; i++) gone.push(await alpha(turned(rot, spots[i])))
      ok('brush: turned ' + rot * 90 + ' degrees, it paints under the pointer', shown && gone.every((a) => a === 0), [shown, gone])
    }
    // ---- 12 million dots: how long one move of the brush takes
    await press(p, 'Choose all'); await press(p, 'Remove')
    await p.js(`(async()=>{const c=new OffscreenCanvas(4000,3000),o=new OffscreenCanvas(512,512);o.getContext('2d').putImageData(kept.orig,0,0);c.getContext('2d').drawImage(o,0,0,4000,3000);const t=new DataTransfer();t.items.add(new File([await c.convertToBlob({type:'image/jpeg',quality:.92})],'big.jpg',{type:'image/jpeg'}));const i=document.getElementById('files');i.files=t.files;i.dispatchEvent(new Event('change'))})()`)
    await p.until(pics(1), 30000); await press(p, 'Take away'); await p.until(`document.querySelector('.pic .see')`, 60000)
    let t = Date.now(); await open(p); console.log('     12 MP: the brush opens in ' + (Date.now() - t) / 1000 + ' s')
    for (const size of [40, 120]) {
      const ms = await p.js(`(async()=>{const s=document.querySelector('.stage'),r=s.getBoundingClientRect(),w=document.getElementById('width');w.value=${size};w.dispatchEvent(new Event('input'))
        const frame=()=>new Promise(requestAnimationFrame),say=(type,i)=>{const k=i%40/40;s.dispatchEvent(new PointerEvent(type,{pointerId:9,pointerType:'mouse',button:0,buttons:1,bubbles:true,cancelable:true,clientX:r.left+r.width*(.3+.4*(Math.floor(i/40)%2?1-k:k)),clientY:r.top+r.height*(.15+.7*i/200)}))},ms=[]
        for(let i=0;i<200;i++){if(i%20===0){if(i)say('pointerup',i-1);say('pointerdown',i);await frame()}
          let a,b;await frame();requestAnimationFrame(()=>a=performance.now());const t=performance.now();say('pointermove',i);const hand=performance.now()-t;requestAnimationFrame(()=>b=performance.now());await frame();ms.push(hand+b-a)}
        say('pointerup',199);return ms.sort((a,b)=>a-b)})()`)
      const median = ms[100], slow = ms.at(-1); console.log(`     12 MP, brush ${size}: 200 moves, median ${median.toFixed(1)} ms, slowest ${slow.toFixed(1)} ms`); ok('brush ' + size + ' on 12 MP keeps up', ms.length === 200 && median < 16, [median, slow])
    }
    const clock = (x) => p.js(`(async()=>{let a,b;await new Promise(requestAnimationFrame);requestAnimationFrame(()=>a=performance.now());const t=performance.now();${x};const hand=performance.now()-t;requestAnimationFrame(()=>b=performance.now());await new Promise(requestAnimationFrame);return Math.round(hand+b-a)})()`)
    console.log('     12 MP: one zoom step ' + (await clock(`document.getElementById('zoom-in').click()`)) + ' ms, one undo ' + (await clock(`document.getElementById('brush-undo').click()`)) + ' ms')
    await done(p); t = Date.now(); const big = await png(p); console.log('     12 MP: saved painted as PNG in ' + (Date.now() - t) / 1000 + ' s'); ok('brush: the saved photo keeps its size', (await dots(p, 'big', big.bytes)) === '4000x3000')
    await p.js(`document.getElementById('undo').click()`); t = Date.now(); await png(p); console.log('     12 MP: the same without painting in ' + (Date.now() - t) / 1000 + ' s')
    // ---- new pages only from here on
    const m = await b.page(375, 740, { touch: true, scale: 2, awake: true }); await catchFiles(m); await m.open(at); ok('phone: every word on the first page fits', await m.js(`[...document.querySelectorAll('.ask *')].every(n=>n.getBoundingClientRect().right<=innerWidth)`)); await m.shot(S + '/phone-start.jpg'); await put(m, 'example.heic', 'chelsea.png', 'coffee.png'); await m.until(pics(3), 15000); await m.js(`document.querySelectorAll('#sheet li')[1].click()`); await sleep(500); await m.shot(S + '/phone.jpg'); ok('phone: nothing sticks out', (await m.js(`document.documentElement.scrollWidth-innerWidth`)) <= 0); await press(m, 'Look closer'); await m.until(`document.querySelector('.big')?.dataset.ready`); await m.shot(S + '/phone-near.jpg'); await press(m, 'Done')
    // ---- the brush on a phone, when the engine finds nothing at all: a stand-in for it answers with an empty cut
    await m.js(`window.Worker=class extends EventTarget{postMessage({id}){setTimeout(()=>this.dispatchEvent(new MessageEvent('message',{data:{id,mask:new Float32Array(16),n:4,stretch:false}})))}terminate(){}}`)
    await press(m, 'Take away'); await m.until(`document.querySelector('.pic .see')`, 30000); await sleep(200)
    await press(m, 'Look closer'); await m.until(`document.querySelector('.big')?.dataset.ready`); await open(m)
    ok('phone: nothing found, the brush opens and says so', /Nothing was found/.test(await m.js(`document.querySelector('.stage p').textContent`)))
    v = await where(m); const paw = [[120, 150], [330, 150]]
    await finger(m, paw, v); await m.shot(S + '/brush-375.jpg'); k = v.k; await pinch(m); v = await where(m)
    ok('phone: two fingers zoom the photo, not the page', v.k > k * 2 && (await m.js('visualViewport.scale')) === 1 && (await undone(m)) === 1, [k, v.k])
    await done(m); ok('phone: Done goes back to the large photo', await m.js(`document.getElementById('near').open`))
    const spare = `(()=>{const c=document.querySelector('.big canvas').getBoundingClientRect(),r=document.querySelector('.big').getBoundingClientRect();return Math.min(c.left-r.left,r.right-c.right,c.top-r.top,r.bottom-c.bottom)})()`, room = []
    for (const [width, height] of [[740, 375], [320, 640], [375, 740]]) { await m.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true }); await sleep(300); room.push(Math.round(await m.js(spare))) }
    ok('phone: the large photo fits again when the phone is turned', room.every((n) => n >= 20), room.join())
    await press(m, 'Done'); await dots(m, 'orig', fs.readFileSync(path.resolve(F, 'chelsea.png'))); await dots(m, 'before', (await png(m)).bytes)
    const got = await m.js(`(()=>{const a=(x,y)=>[...kept.before.data.slice((y*kept.before.width+x)*4,(y*kept.before.width+x)*4+4)].join(),o=(x,y)=>[...kept.orig.data.slice((y*kept.orig.width+x)*4,(y*kept.orig.width+x)*4+4)].join();return [a(220,150)===o(220,150),a(220,260).split(',')[3]]})()`)
    ok('phone: what was painted by hand is saved, the rest is clear', got[0] && got[1] === '0', got)
    await m.size(320, 640); await sleep(300); await m.js(`scrollTo(0,0)`)
    const fits = () => m.js(`[...document.querySelectorAll('#fix button, #fix input, #fix .strip label, #fix .strip .note')].filter(n=>{const r=n.getBoundingClientRect();return r.left<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||(n.matches('button,input')&&r.height<43.5)||n.scrollWidth>n.clientWidth+1&&n.matches('button')}).map(n=>n.textContent||n.id).join()`)
    ok('phone 320: the button for the brush is big enough and fits', await m.js(`(()=>{const r=[...document.querySelectorAll('#side button')].find(b=>b.textContent==='Fix the edges').getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth})()`))
    await open(m); v = await where(m); await finger(m, [[150, 90], [300, 220]], v); ok('phone 320: nothing in the brush is cut off', (await fits()) === '', await fits()); await m.shot(S + '/brush-320.jpg')
    await m.size(375, 740); await sleep(300); ok('phone 375: nothing in the brush is cut off', (await fits()) === '', await fits()); await done(m)
    // ---- The other languages, at /es/, /pt/ and /de/, at the end.
    const es = at + 'es/', started = `!!document.getElementById('tools')?.children.length`
    const EN = (await import('../web/words.mjs')).default
    const texts = (o) => Object.values(o).flatMap((v) => (typeof v === 'object' ? texts(v) : typeof v === 'function' ? [0, 1, 2].map((n) => v(n, n, n)) : [v]))
    const html = (file) => { const h = fs.readFileSync(new URL('../web/' + file, import.meta.url), 'utf8'); return [h.replace(/<[^>]+>/g, ' '), ...[...h.matchAll(/(?:content|aria-label)="([^"]+)"/g)].map((m) => m[1])] }
    const tokens = (t) => t.toLowerCase().match(/\p{L}{2,}/gu) ?? []
    const names = ['Free Photo', 'phone photo.jpg', 'example.heic', 'chelsea.png', 'coffee.png', 'astronaut.png', 'rota.png', 'nada.jpg', 'papel.pdf', 'larga.png']
    // what a person can see or hear, without the link to the other language and the name of the app
    const visible = `(()=>{const out=[document.title];for(const e of document.querySelectorAll('body *')){if(e.closest('#langs,.name,noscript,script')||!e.checkVisibility())continue;for(const n of e.childNodes)if(n.nodeType===3&&e.tagName!=='OPTION')out.push(n.textContent);for(const a of ['aria-label','title','placeholder','alt'])out.push(e.getAttribute(a));if(e.tagName==='SELECT')out.push(...[...e.options].map(o=>o.text))}return out.filter(Boolean).join(' | ')})()`
    const cutOff = `(()=>{const bad=[],seen=e=>!!e&&e.checkVisibility()&&e.getBoundingClientRect().width>0,x=document.createElement('canvas').getContext('2d')
      if(document.documentElement.scrollWidth>innerWidth)bad.push('the page is wider than the screen')
      for(const e of document.querySelectorAll('#bar,#side,.strip,dialog[open],#said'))if(seen(e)&&e.scrollWidth>e.clientWidth+1)bad.push((e.id||e.className)+' scrolls sideways')
      for(const e of document.querySelectorAll('button,a,select,input:not([type=file]),h1,p,label,legend,span,output')){if(!seen(e))continue;const r=e.getBoundingClientRect(),c=getComputedStyle(e),t=(e.textContent||e.id||e.tagName).slice(0,40)
        if(r.left<-1||r.right>innerWidth+1||(e.clientWidth&&e.scrollWidth>e.clientWidth+1))bad.push('sticks out: '+t)
        if(e.tagName==='BUTTON'&&(e.clientHeight-parseFloat(c.paddingTop)-parseFloat(c.paddingBottom))/(parseFloat(c.lineHeight)||22)>2.6&&e.scrollHeight>60)bad.push('three lines: '+t)
        if(e.tagName==='SELECT'){const q=e.cloneNode(true);q.style.cssText='position:absolute;visibility:hidden;width:max-content;min-width:0';e.after(q);if(e.offsetWidth<q.offsetWidth-1)bad.push('cut in the list: '+e.options[e.selectedIndex].text+' '+e.offsetWidth+'/'+q.offsetWidth);q.remove()}}
      for(const e of document.querySelectorAll('dialog[open] .strip button'))if(seen(e)&&e.getBoundingClientRect().bottom>innerHeight+1)bad.push('below the screen: '+e.textContent)
      if(innerWidth===375)for(const e of document.querySelectorAll('#tools button'))if(seen(e)&&e.offsetHeight>46)bad.push('two lines: '+e.textContent)
      return bad.join(', ')})()`
    const heard = `window.heard=[];new MutationObserver(()=>{const t=document.getElementById('said')?.textContent;if(t&&window.heard.at(-1)!==t)window.heard.push(t)}).observe(document,{subtree:true,childList:true,characterData:true})`
    // files made in the page: nothing is written next to the fixtures
    const hand = (p, list) => p.js(`(async()=>{const t=new DataTransfer();for(const [name,kind] of ${JSON.stringify(list)}){let part=[];if(kind==='rota')part=[new Uint8Array([137,80,78,71,13,10,26,10,1,2,3])];if(kind==='papel')part=['%PDF-1.4 nothing'];if(kind==='larga'){const c=new OffscreenCanvas(17000,60);c.getContext('2d').fillRect(0,0,900,60);part=[await c.convertToBlob()]}t.items.add(new File(part,name))}const i=document.getElementById('files');i.files=t.files;i.dispatchEvent(new Event('change'))})()`)
    const pick = (p, n) => p.js(`document.querySelectorAll('#sheet li')[${n}].click()`), said = (p) => p.js(`document.getElementById('said').textContent`)
    const fake = (p, mask) => p.js(`window.Worker=class extends EventTarget{postMessage({id}){setTimeout(()=>this.dispatchEvent(new MessageEvent('message',{data:${mask ? '{id,mask:new Float32Array(16),n:4,stretch:false}' : "{id,error:'stand-in'}"}})))}terminate(){}}`)
    const whole = async (l, p, wide) => {
      const W = (await import(`../web/words.${l}.mjs`)).default, own = new Set(tokens([...texts(W), ...html(l + '/index.html')].join(' ')))
      const onlyEnglish = new Set(tokens([...texts(EN), ...html('index.html')].join(' ')).filter((x) => !own.has(x)))
      const english = (t) => { for (const n of names) t = t.split(n).join(' '); return [...new Set(tokens(t).filter((x) => onlyEnglish.has(x)))].join() }
      const phone = wide < 700, tall = phone ? 740 : 800, shot = (name, width) => p.shot(`${S}/${l}-${name}-${width}.jpg`), heardAll = []
      const fine = async (where, width) => { await sleep(200); const left = english(await p.js(visible)), cut = await p.js(cutOff); ok(`${l} ${width}: ${where}: all in the language, nothing cut off`, !left && !cut, left + ' / ' + cut) }
      // every state on the phone is looked at at 320 px too
      const look = async (where, name) => { await fine(where, wide); if (name) await shot(name, wide); if (phone) { await p.size(320, 640); await fine(where, 320); if (name) await shot(name, 320); await p.size(375, tall); await sleep(150) } }
      const side = async (name) => { await p.js(`document.getElementById('side').scrollIntoView();document.getElementById('side').scrollTop=0`); await sleep(100); await shot(name, wide); await p.js(`[...document.querySelectorAll('#side fieldset')].at(-1).scrollIntoView({block:'end'})`); await sleep(100); await shot(name + '-file', wide); await p.js(`scrollTo(0,0)`) }
      const open = async () => { heardAll.push(...await p.js('window.heard??[]')); await p.open(at + l + '/'); await p.until(started) }
      await catchFiles(p); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: heard }); await p.open(at + l + '/'); await p.until(started)
      await look('the start page', 'start')
      await p.js(`document.querySelector('#langs summary').click()`); await look('the list of languages', 'langs')
      ok(`${l} ${wide}: the list has the other three, each 44 px high`, (await p.js(`[...document.querySelectorAll('#langs a')].filter(a=>a.checkVisibility()&&a.getBoundingClientRect().height>=44).length`)) === 3)
      await p.js(`document.querySelector('h1').click()`); ok(`${l} ${wide}: a click beside it closes the list`, await p.js(`!document.querySelector('#langs details').open`))
      await put(p, 'chelsea.png'); await p.until(pics(1), 15000)
      ok(`${l} ${wide}: the list is gone once a photo is added`, await p.js(`!document.querySelector('#langs summary').checkVisibility()`))
      await look('one photo', 'one'); await side('one-side')
      await press(p, W.look); await p.until(`document.querySelector('.big')?.dataset.ready`); await look('look closer, one photo'); await press(p, W.done)
      await put(p, 'example.heic', 'coffee.png', 'astronaut.png'); await p.until(pics(4), 25000); await look('many photos', 'many')
      await pick(p, 1); await look('one photo chosen'); await press(p, W.save(1)); const jpg = await given(p, '.jpg'), wh = jpegSize(jpg.bytes)
      ok(`${l} ${wide}: opens a HEIC and saves a JPG`, jpg.name === 'example.jpg' && !!wh && wh[0] > 100, [jpg.name, wh]); await look('one saved')
      await pick(p, 2); await look('two photos chosen'); await pick(p, 1); await pick(p, 2)
      await press(p, W.back.clear); await p.until(`document.querySelectorAll('.pic .see').length===4`, 60000); await sleep(300); ok(`${l} ${wide}: background taken away`, true)
      await look('the backgrounds are away', 'cut'); await side('cut-side')
      await press(p, W.back.color); await sleep(400); await look('a colored background'); await press(p, W.back.clear); await sleep(300)
      await pick(p, 0); await press(p, W.fix.open); await p.until(`document.querySelector('.stage')?.dataset.ready`, 30000); await sleep(150); await look('fix the edges', 'fix')
      await p.js(`document.getElementById('brush-done').click()`); await p.until(`!document.querySelector('.stage')`)
      await press(p, W.look); await p.until(`document.querySelector('.big')?.dataset.ready`); await look('look closer, background away', 'near'); await press(p, W.done); await pick(p, 0)
      await p.js(`window.given=[]`); await press(p, W.save(4)); const zip = await given(p, '.zip'); await p.until(`document.getElementById('said').textContent.includes('${W.file.zip}.zip')`)
      ok(`${l} ${wide}: the zip has a name in the language`, zip.name === W.file.zip + '.zip', zip.name); await look('saved', 'saved')
      await open(); await hand(p, [['rota.png', 'rota'], ['nada.jpg', 'nada'], ['papel.pdf', 'papel']]); await p.until(`document.getElementById('said').className==='bad'&&/papel/.test(document.getElementById('said').textContent)`)
      const bad = await said(p); ok(`${l} ${wide}: a broken, an empty and a wrong file are named`, [W.broken('rota.png'), W.empty('nada.jpg'), W.unknown('papel.pdf')].every((x) => bad.includes(x)), bad); await look('three files that do not open', 'errors')
      await hand(p, [['larga.png', 'larga']]); await p.until(pics(1), 30000); ok(`${l} ${wide}: a very large photo is told`, (await said(p)).includes('larga.png' + W.less('', 1, 1).split('.')[0])); await look('a very large photo')
      // things that go wrong, with stand-ins. What the app writes to the console then is expected.
      const before = b.errors.length
      await open(); await put(p, 'chelsea.png'); await p.until(pics(1), 15000); await fake(p, false); await press(p, W.back.clear); await p.until(`document.getElementById('said').className==='bad'`); await look('the background could not be taken away', 'failed')
      await p.js(`window.toBlob=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(f){f(null)}`); await press(p, W.save(1)); await p.until(`document.getElementById('said').textContent.includes(${JSON.stringify(W.failed)})`); await look('saving failed'); await p.js(`HTMLCanvasElement.prototype.toBlob=window.toBlob`)
      await fake(p, true); await press(p, W.back.clear); await p.until(`document.querySelector('.pic .see')`, 30000); await press(p, W.fix.open); await p.until(`document.querySelector('.stage')?.dataset.ready`, 30000); await look('nothing was found', 'nothing'); await p.js(`document.getElementById('brush-done').click()`); await p.until(`!document.querySelector('.stage')`)
      await p.js(`window.createImageBitmap=()=>Promise.reject(new Error('stand-in'))`); await press(p, W.fix.open); await p.until(`document.querySelector('.stage p')?.textContent.includes(${JSON.stringify(W.fix.failed)})`); await look('the brush cannot open it'); await p.js(`document.getElementById('brush-done').click()`)
      await sleep(200); b.errors.splice(before)
      heardAll.push(...await p.js('window.heard')); const left = english(heardAll.join(' | '))
      ok(`${l} ${wide}: every message was in the language`, heardAll.length > 10 && !left, left + ' in ' + heardAll.length)
      await p.close()
    }
    for (const l of ['es', 'pt', 'de']) {
      await whole(l, await b.page(1280, 800, { awake: true }), 1280)
      await whole(l, await b.page(375, 740, { touch: true, scale: 2, awake: true }), 375)
    }
    // by link to the other language and back. The website never goes there by itself.
    const on = (p, where, lang) => p.until(`location.pathname===${JSON.stringify(where)}&&document.documentElement.lang===${JSON.stringify(lang)}&&` + started)
    const follow = (p, to) => p.js(`document.querySelector('#langs a[lang=${to}]').click()`), heading = (p) => p.js(`document.querySelector('h1').textContent`), address = (p) => p.js('location.pathname')
    const computer = async (p, acceptLanguage) => p.send('Emulation.setUserAgentOverride', { userAgent: await p.js('navigator.userAgent'), acceptLanguage })
    const w = await b.page(1280, 800, { awake: true }); await w.open(es); await on(w, '/es/', 'es')
    await follow(w, 'en'); await on(w, '/', 'en'); ok('link: Spanish to English', (await heading(w)) === 'Photos in, ready to send')
    await follow(w, 'es'); await on(w, '/es/', 'es'); ok('link: English to Spanish', (await heading(w)) === 'Tus fotos, listas para enviar')
    for (const [l, title] of [['pt', 'Suas fotos, prontas para enviar'], ['de', 'Deine Fotos, fertig zum Verschicken']]) { await follow(w, l); await on(w, `/${l}/`, l); ok('link: on to ' + l, (await heading(w)) === title) }
    await computer(w, 'es-MX'); await w.open(at); await on(w, '/', 'en'); await sleep(500)
    const stayed = await w.js(`navigator.language+' '+location.pathname+' '+localStorage.length`); ok('website: a Spanish computer stays on the address it asked for', stayed === 'es-MX / 0', stayed); await w.close()
    // the installed app, played by a stand-in for what Tauri gives the page
    const app = await b.page(1280, 800, { awake: true }); await app.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__TAURI_INTERNALS__={invoke:async()=>null}' }); await computer(app, 'es-MX')
    await app.open(at); await on(app, '/es/', 'es'); ok('app: the first time in the language of the computer', true)
    await follow(app, 'en'); await on(app, '/', 'en'); await app.open(at); await sleep(500); ok('app: English was chosen last, so English', (await address(app)) === '/')
    await computer(app, 'en-US'); await follow(app, 'es'); await on(app, '/es/', 'es'); await app.open(at); await on(app, '/es/', 'es'); ok('app: Spanish was chosen last, so Spanish', true)
    for (const [l, computers] of [['pt', 'pt-BR'], ['de', 'de-AT']]) { await app.js('localStorage.clear()'); await computer(app, computers); await app.open(at); await on(app, `/${l}/`, l); ok(`app: a computer in ${computers} starts in ${l}`, true) }
    await computer(app, 'en-US'); await app.js('localStorage.clear()'); await app.open(at); await sleep(500); ok('app: an English computer starts in English', (await address(app)) === '/'); await app.close()
    // without internet: the server is stopped. The app keeps the files by itself only over https, so the check asks for it here.
    const o = await b.page(1280, 800, { awake: true }); await catchFiles(o); await o.open(es); await on(o, '/es/', 'es')
    await o.js(`navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>1)`); await o.until(`!!navigator.serviceWorker.controller`, 20000)
    server.close(); server.closeAllConnections()
    ok('offline: the server is gone', await fetch(at).then(() => false, () => true))
    await o.open(at); await on(o, '/', 'en'); ok('offline: the English page opens', (await heading(o)) === 'Photos in, ready to send')
    await o.open(es); await on(o, '/es/', 'es'); ok('offline: the Spanish page opens, in Spanish', (await o.js(`document.getElementById('choose').textContent`)) === 'Elegir fotos')
    await put(o, 'example.heic'); await o.until(pics(1), 30000); await press(o, 'Guardar foto'); const off = (await given(o, '.jpg')).name; ok('offline: opens a HEIC and saves a JPG at /es/', off === 'example.jpg', off)
    await press(o, 'Quitar'); await o.until(`document.querySelector('.pic .see')`, 60000); ok('offline: the background is taken away at /es/', true)
  }
  ok('no errors in the browser', !b.errors.length, b.errors.join(' | '))
} catch (e) { ok('ran to the end', false, e.message + ' ' + b.errors.join(' | ')) } finally { b.close(); server.close(); server.closeAllConnections() }
