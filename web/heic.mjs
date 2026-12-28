// Runs in the background: turns one iPhone photo (HEIC) into plain dots with libheif (LGPL-3.0, see vendor/heif).
import libheif from './vendor/heif/libheif-bundle.mjs'
import { colorsOf } from './color.mjs'
let lib
addEventListener('message', async ({ data: { id, bytes } }) => {
  try {
    lib ??= await libheif()
    const image = new lib.HeifDecoder().decode(bytes)[0], w = image.get_width(), h = image.get_height()
    const got = await new Promise((yes, no) => image.display({ data: new Uint8ClampedArray(w * h * 4).fill(255), width: w, height: h }, (r) => (r ? yes(r) : no(new Error('no picture')))))
    image.free()
    postMessage({ id, w, h, colors: colorsOf(bytes), pixels: got.data }, [got.data.buffer])
  } catch (e) { postMessage({ id, error: String(e?.message ?? e) }) }
})
