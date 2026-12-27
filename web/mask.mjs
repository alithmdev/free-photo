// Helps to cut a subject out cleanly: soft edges get the subject's own color, not a rim of the old background.
// After "Approximate Fast Foreground Colour Estimation" (Forte, 2021). Works on plain arrays.

/** Mean over a square around each point, on one channel, in a time that doesn't depend on r. */
export function blur(a, w, h, r) {
  const t = new Float32Array(a.length), out = new Float32Array(a.length)
  for (let y = 0; y < h; y++) { let s = 0, n = 0; const o = y * w; for (let x = 0; x < Math.min(r, w); x++) { s += a[o + x]; n++ } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[o + x + r]; n++ } if (x - r - 1 >= 0) { s -= a[o + x - r - 1]; n-- } t[o + x] = s / n } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; n++ } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++ } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n-- } out[y * w + x] = s / n } }
  return out
}

/** Changes the colors of half see-through dots in `rgba` (its own see-through values are the cut). */
export function cleanEdges(rgba, w, h, r = Math.max(4, Math.round(Math.max(w, h) / 90))) {
  const n = w * h, A = new Float32Array(n)
  let soft = 0
  for (let i = 0; i < n; i++) { const a = rgba[i * 4 + 3]; A[i] = a / 255; if (a > 2 && a < 250) soft++ }
  if (!soft) return rgba
  const bA = blur(A, w, h, r), c = new Float32Array(n), d = new Float32Array(n)
  for (let ch = 0; ch < 3; ch++) {
    for (let i = 0; i < n; i++) { const v = rgba[i * 4 + ch]; c[i] = v * A[i]; d[i] = v * (1 - A[i]) }
    const f = blur(c, w, h, r), b = blur(d, w, h, r)
    for (let i = 0; i < n; i++) {
      const a = A[i]
      if (a <= 0.008 || a >= 0.98) continue
      const F = f[i] / (bA[i] + 1e-5), B = b[i] / (1 - bA[i] + 1e-5)
      rgba[i * 4 + ch] = F + a * (rgba[i * 4 + ch] - a * F - (1 - a) * B)
    }
  }
  return rgba
}

/** The model's answer as see-through values from 0 to 255. Very faint haze becomes nothing. */
export function toAlpha(m, stretch = true) {
  let lo = 0, hi = 1
  if (stretch) { lo = Infinity; hi = -Infinity; for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v } }
  const out = new Uint8ClampedArray(m.length), k = 1 / (hi - lo || 1)
  for (let i = 0; i < m.length; i++) { const v = (m[i] - lo) * k; out[i] = v < 0.04 ? 0 : v > 0.96 ? 255 : ((v - 0.04) / 0.92) * 255 }
  return out
}

/**
 * Pulls a soft, small cut onto the real edges of the photo (guided filter, He 2010).
 * rgba: the photo, alpha: 0 to 255 at the same size. Gives a new alpha.
 */
export function sharpen(rgba, alpha, w, h, r = Math.max(3, Math.round(Math.max(w, h) / 110)), eps = 4e-4) {
  const n = w * h, mean = (f) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = f(i); return blur(a, w, h, r) }
  const g = [0, 1, 2].map((c) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rgba[i * 4 + c] / 255; return a }), p = new Float32Array(n); for (let i = 0; i < n; i++) p[i] = alpha[i] / 255
  const mg = g.map((a) => blur(a, w, h, r)), mp = blur(p, w, h, r), cov = g.map((a) => mean((i) => a[i] * p[i])), v = {}
  for (const [a, b] of [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]]) v[a + '' + b] = mean((i) => g[a][i] * g[b][i])
  const A = [0, 1, 2].map(() => new Float32Array(n)), B = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = mg[0][i], y = mg[1][i], z = mg[2][i], m = mp[i], a = v['00'][i] - x * x + eps, b = v['01'][i] - x * y, c = v['02'][i] - x * z, d = v['11'][i] - y * y + eps, e = v['12'][i] - y * z, f = v['22'][i] - z * z + eps
    const k = cov[0][i] - x * m, l = cov[1][i] - y * m, q = cov[2][i] - z * m, ia = d * f - e * e, ib = c * e - b * f, ic = b * e - c * d, det = a * ia + b * ib + c * ic
    const s = (ia * k + ib * l + ic * q) / det, t = (ib * k + (a * f - c * c) * l + (b * c - a * e) * q) / det, u = (ic * k + (b * c - a * e) * l + (a * d - b * b) * q) / det
    A[0][i] = s; A[1][i] = t; A[2][i] = u; B[i] = m - s * x - t * y - u * z
  }
  const mA = A.map((a) => blur(a, w, h, r)), mB = blur(B, w, h, r), out = new Uint8ClampedArray(n)
  for (let i = 0; i < n; i++) { const s = mA[0][i] * g[0][i] + mA[1][i] * g[1][i] + mA[2][i] * g[2][i] + mB[i]; out[i] = s < 0.06 ? 0 : s > 0.94 ? 255 : ((s - 0.06) / 0.88) * 255 }
  return out
}
