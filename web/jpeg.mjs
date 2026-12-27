// Reads a JPEG without decoding it: its size, how the camera was held, and a copy without the hidden notes
// (place, date, phone model). The picture data itself stays as it is, so nothing gets blurrier.
export function readJpeg(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null
  const keep = [b.subarray(0, 2)]
  let i = 2, w = 0, h = 0, parts = 0, turned = 1, hidden = false
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null
    if (b[i + 1] === 0xff) { i++; continue }
    const type = b[i + 1], size = (b[i + 2] << 8) | b[i + 3], end = i + 2 + size
    if (size < 2 || end > b.length) return null
    const name = String.fromCharCode(...b.subarray(i + 4, i + 16))
    if (type >= 0xc0 && type <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(type)) { h = (b[i + 5] << 8) | b[i + 6]; w = (b[i + 7] << 8) | b[i + 8]; parts = b[i + 9] }
    if (type === 0xe1 && name.startsWith('Exif')) turned = orientation(b.subarray(i + 10, end)) || turned
    const color = (type === 0xe2 && name.startsWith('ICC_PROFILE')) || (type === 0xee && name.startsWith('Adobe'))
    const note = (type >= 0xe1 && type <= 0xef && !color) || type === 0xfe
    if (note) hidden = true
    else keep.push(b.subarray(i, end))
    i = end
    if (type === 0xda) { // the picture starts. Phones hide more pictures, or a film, behind its end: those go too.
      let e = i // within one picture FF D9 only means its end, also when it comes in several passes
      while (e + 1 < b.length && !(b[e] === 0xff && b[e + 1] === 0xd9)) e++
      const stop = Math.min(e + 2, b.length)
      if (stop < b.length) hidden = true
      keep.push(b.subarray(i, stop))
      const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0))
      let at = 0
      for (const k of keep) { out.set(k, at); at += k.length }
      return w && h ? { w, h, parts, turned, hidden, bytes: out } : null
    }
  }
  return null
}

function orientation(t) {
  if (t.length < 14) return 0
  const le = t[0] === 0x49, v = new DataView(t.buffer, t.byteOffset, t.length)
  const at = v.getUint32(4, le)
  if (at + 2 > t.length) return 0
  const n = v.getUint16(at, le)
  for (let k = 0; k < n; k++) {
    const e = at + 2 + k * 12
    if (e + 12 > t.length) return 0
    if (v.getUint16(e, le) === 0x0112) { const o = v.getUint16(e + 8, le); return o >= 1 && o <= 8 ? o : 0 }
  }
  return 0
}

/** What kind of file this really is, from its first bytes. The ending of the name is not trusted. */
export function kindOf(b) {
  const s = String.fromCharCode(...b.subarray(0, 1024))
  if (s.includes('%PDF-')) return 'pdf'
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg'
  if (s.startsWith('\x89PNG')) return 'png'
  if (s.startsWith('GIF8') || s.startsWith('BM') || (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP')) return 'picture'
  if (s.slice(4, 8) === 'ftyp') return /hei[cfsxm]|hev[cx]|mif1|msf1/.test(s.slice(8, 40)) && !/avif/.test(s.slice(8, 40)) ? 'heic' : /avi[fs]/.test(s.slice(8, 40)) ? 'picture' : ''
  return ''
}
