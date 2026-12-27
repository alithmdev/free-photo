// Makes the PNG icons from icon.svg: EDGE=<edge.mjs> node checks/icons.mjs
import fs from 'node:fs'; import { pathToFileURL } from 'node:url'
const { edge } = await import(pathToFileURL(process.env.EDGE)), b = await edge([]), svg = fs.readFileSync('web/icon.svg').toString('base64')
const p = await b.page(600, 600); await p.open('data:text/html,<p>')
for (const s of [180, 192, 512]) { const u = await p.js(`new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=${s};c.getContext('2d').drawImage(i,0,0,${s},${s});r(c.toDataURL('image/png'))};i.src='data:image/svg+xml;base64,${svg}'})`); fs.writeFileSync(`web/icon-${s}.png`, Buffer.from(u.split(',')[1], 'base64')) }
b.close()
