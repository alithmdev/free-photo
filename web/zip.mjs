// A plain .zip without packing: PDFs and JPEGs are packed already.
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n })
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
export function zip(files) {
  const out = [], list = []
  let at = 0
  const put = (b, to = out) => { to.push(b); return b.length }
  for (const { name, bytes } of files) {
    const n = new TextEncoder().encode(name), sum = crc(bytes)
    const head = (central) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30)); let o = 0
      const u16 = (x) => { v.setUint16(o, x, true); o += 2 }, u32 = (x) => { v.setUint32(o, x, true); o += 4 }
      u32(central ? 0x02014b50 : 0x04034b50); if (central) u16(20); u16(20); u16(0x0800); u16(0); u16(0); u16(0x21) // UTF-8 names, no date
      u32(sum); u32(bytes.length); u32(bytes.length); u16(n.length); u16(0)
      if (central) { u16(0); u16(0); u16(0); u32(0); u32(at) }
      return new Uint8Array(v.buffer)
    }
    put(head(true), list); put(n, list)
    at += put(head(false)) + put(n) + put(bytes)
  }
  const size = list.reduce((s, b) => s + b.length, 0), end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true)
  return new Blob([...out, ...list, end.buffer], { type: 'application/zip' })
}
