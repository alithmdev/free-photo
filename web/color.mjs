// Which colors a photo was written in. iPhones use Display P3, which has stronger greens and reds than plain color.
const at = (b, o, s) => { for (let i = 0; i < s.length; i++) if (b[o + i] !== s.charCodeAt(i)) return false; return true }
/** 'display-p3' or 'srgb', read from the color part of an iPhone photo (HEIC). */
export function colorsOf(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), most = Math.min(b.length - 12, 1 << 20) // this part stands before the picture
  for (let o = 4; o < most; o++) {
    if (b[o] !== 0x63 || !at(b, o, 'colr')) continue
    if (at(b, o + 4, 'nclx')) { if (o + 10 <= b.length && v.getUint16(o + 8) === 12) return 'display-p3'; continue }
    if (!at(b, o + 4, 'prof') && !at(b, o + 4, 'rICC')) continue
    const end = Math.min(b.length, o - 4 + v.getUint32(o - 4)); let name = '' // the name can be written with an empty byte between the letters
    for (let i = o + 8; i < end; i++) if (b[i] > 31 && b[i] < 127) name += String.fromCharCode(b[i])
    if (name.includes('Display P3')) return 'display-p3'
  }
  return 'srgb'
}
