/* Finds the songs in the sound of a film. Runs in a worker, on the device.
   A song holds its notes, so neighbouring moments share the same notes. Talking and noise do not.
   in: {type:"start"} , {type:"part",pcm,sr} for each minute in order , {type:"end"}   out: {type:"songs",songs:[[from,to]],line} */
"use strict";
const N = 4096, HOP = 2048; let sr = 11025, rest = new Float32Array(0), rows = [], win = null, cs, sn, rv, bins;
function plan() {
  win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)); cs = new Float32Array(N / 2); sn = new Float32Array(N / 2); rv = new Uint32Array(N);
  for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); }
  for (let i = 0; i < N; i++) { let x = i, y = 0; for (let j = 0; j < 12; j++) { y = y << 1 | x & 1; x >>= 1; } rv[i] = y; }
  bins = []; for (let k = 2; k < N / 2; k++) { const f = k * sr / N; if (f >= 130 && f <= 1800) bins.push([k, ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12]); }
}
function frame(x, at) {
  const re = new Float32Array(N), im = new Float32Array(N); let e = 0;
  for (let i = 0; i < N; i++) { const v = x[at + i]; e += v * v; re[rv[i]] = v * win[i]; }
  for (let z = 2; z <= N; z <<= 1) { const h = z >> 1, st = N / z; for (let i = 0; i < N; i += z) for (let j = 0, k = 0; j < h; j++, k += st) { const a = i + j, d = a + h, p = re[d] * cs[k] + im[d] * sn[k], q = im[d] * cs[k] - re[d] * sn[k]; re[d] = re[a] - p; im[d] = im[a] - q; re[a] += p; im[a] += q; } }
  /* only clear peaks count as notes, so noise writes nothing steady */
  const m = new Float32Array(N / 2); for (let k = 1; k < N / 2; k++) m[k] = Math.hypot(re[k], im[k]);
  const c = new Float32Array(12); for (const [k, p] of bins) if (m[k] > m[k - 1] && m[k] >= m[k + 1]) c[p] += Math.sqrt(m[k]) * Math.min(4, m[k] / (m[k - 2] + m[k + 2] + 1e-9));
  const s = c.reduce((a, b) => a + b, 0) / 12; for (let i = 0; i < 12; i++) c[i] -= s; rows.push({ c, e: Math.sqrt(e / N) });
}
function eat(pcm) { const x = new Float32Array(rest.length + pcm.length); x.set(rest); x.set(pcm, rest.length); let i = 0; for (; i + N <= x.length; i += HOP) frame(x, i); rest = x.slice(i); }
function songs() {
  const fps = sr / HOP, n = rows.length, like = new Float32Array(n), W = Math.round(5 * fps), top = [...rows].map(r => r.e).sort((a, b) => a - b)[Math.floor(n * .9)] || 1;
  for (let i = 2; i < n; i++) { const a = rows[i].c, b = rows[i - 2].c; let d = 0, x = 0, y = 0; for (let j = 0; j < 12; j++) { d += a[j] * b[j]; x += a[j] * a[j]; y += b[j] * b[j]; } like[i] = rows[i].e < top * .02 ? 0 : Math.max(0, d / Math.sqrt(x * y + 1e-12)); }
  const sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + like[i]; const line = Array.from({ length: n }, (_, i) => { const a = Math.max(0, i - W), b = Math.min(n, i + W); return (sum[b] - sum[a]) / (b - a); });
  /* it begins at a clear value and goes on while the value stays fair */
  const out = []; let a = -1, best = 0; for (let i = 0; i <= n; i++) { const v = i < n ? line[i] : 0; if (a < 0) { if (v > LOW) { a = i; best = v; } } else { best = Math.max(best, v); if (v <= LOW) { if (best > HIGH) out.push([a / fps, i / fps]); a = -1; } } }
  const join = []; for (const s of out) { const l = join.at(-1); if (l && s[0] - l[1] < 9) l[1] = s[1]; else join.push(s); }
  const small = []; const st = Math.max(1, Math.floor(n / 240)); for (let i = 0; i < n; i += st) small.push(+line[i].toFixed(2));
  return { songs: join.filter(s => s[1] - s[0] >= 25).map(s => s.map(v => +v.toFixed(1))), line: small };
}
const LOW = .56, HIGH = .66;
self.onmessage = e => { const m = e.data; if (m.type === "start") { rows = []; rest = new Float32Array(0); win = null; } else if (m.type === "part") { if (!win) { sr = m.sr; plan(); } eat(m.pcm); postMessage({ type: "ate" }); } else if (m.type === "end") postMessage({ type: "songs", ...songs() }); };
