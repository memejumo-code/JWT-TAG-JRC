/* Listens to a recording on this device and says how loud it is, where it hit the top, and whether left and right differ.
   Loudness is measured as broadcasters do it (ITU-R BS.1770, with both gates). The file is never sent anywhere. */
const db = x => x > 0 ? 20 * Math.log10(x) : -120, lufs = e => e > 0 ? -.691 + 10 * Math.log10(e) : -120;
/* the ear hears little of the very low and more of the high: two filters, made for the speed of this file */
function weigh(fs) {
  const f0 = 1681.974450955533, G = 3.999843853973347, Q = .7071752369554196, K = Math.tan(Math.PI * f0 / fs), Vh = 10 ** (G / 20), Vb = Vh ** .4996667741545416, a0 = 1 + K / Q + K * K;
  const f1 = 38.13547087602444, Q1 = .5003270373238773, K1 = Math.tan(Math.PI * f1 / fs), b0 = 1 + K1 / Q1 + K1 * K1;
  return [[(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], [1, -2, 1, 2 * (K1 * K1 - 1) / b0, (1 - K1 / Q1 + K1 * K1) / b0]];
}
class Meter {
  constructor(fs, ch) { this.fs = fs; this.ch = ch; this.F = weigh(fs); this.z = Array.from({ length: ch }, () => new Float64Array(4)); this.hop = Math.round(fs / 10); this.n = 0; this.e = 0; this.E = []; this.pk = 0; this.P = []; this.top = 0; this.over = []; this.at = 0; this.sum = 0; this.dif = 0; }
  add(buf, from, to) {
    const { ch, F: [A, B], hop } = this, C = []; for (let c = 0; c < ch; c++) C.push(buf.getChannelData(c)); const L = C[0], R = C[1];
    for (let i = from; i < to; i++) {
      let e = 0; for (let c = 0; c < ch; c++) { const x = C[c][i], z = this.z[c], a = x < 0 ? -x : x; if (a > this.pk) this.pk = a; const v = A[0] * x + z[0]; z[0] = A[1] * x - A[3] * v + z[1]; z[1] = A[2] * x - A[4] * v; const y = B[0] * v + z[2]; z[2] = B[1] * v - B[3] * y + z[3]; z[3] = B[2] * v - B[4] * y; e += y * y; if (a >= .9995) { const s = (this.at + i - from) / this.fs, o = this.over.at(-1); if (o && s - o.to < 1.5) { o.to = s; o.n++; if (a > o.p) o.p = a; } else if (this.over.length < 4000) this.over.push({ at: s, to: s, n: 1, p: a }); } }
      if (R) { const d = L[i] - R[i]; this.dif += d * d; this.sum += L[i] * L[i] + R[i] * R[i]; }
      this.e += e; if (++this.n === hop) { this.E.push(this.e / hop); this.P.push(this.pk); if (this.pk > this.top) this.top = this.pk; this.e = 0; this.n = 0; this.pk = 0; }
    } this.at += to - from;
  }
  end() {
    const E = this.E, W = []; for (let i = 0; i + 4 <= E.length; i++) W.push((E[i] + E[i + 1] + E[i + 2] + E[i + 3]) / 4); const mean = L => L.reduce((a, b) => a + b, 0) / (L.length || 1), G = W.filter(x => lufs(x) > -70), g = lufs(mean(G)) - 10, I = G.length ? lufs(mean(G.filter(x => lufs(x) > g))) : -120, dur = this.at / this.fs;
    /* one number for every two seconds, for the picture and for sudden jumps */
    const S = []; for (let i = 0; i < E.length; i += 20) S.push({ at: i / 10, l: lufs(mean(E.slice(i, i + 20))), p: db(Math.max(...this.P.slice(i, i + 20))) }); const avg = (i, n) => lufs(mean(S.slice(Math.max(0, i), i + n).map(s => 10 ** ((s.l + .691) / 10)))), J = [];
    for (let i = 5; i + 5 <= S.length; i++) { const a = avg(i - 5, 5), b = avg(i, 5); if (Math.min(a, b) > I - 25 && Math.abs(b - a) >= 7) J.push({ at: S[i].at, d: b - a }); } const jumps = []; J.forEach(j => { const o = jumps.at(-1); if (o && j.at - o.last < 12) { o.last = j.at; if (Math.abs(j.d) > Math.abs(o.d)) { o.d = j.d; o.at = j.at; } } else jumps.push({ ...j, last: j.at }); });
    const live = S.filter(s => s.l > I - 20), loud = live.reduce((a, b) => !a || b.l > a.l ? b : a, null), i0 = this.P.reduce((m, x, i, L) => x > L[m] ? i : m, 0);
    return { dur, lufs: I, peak: db(Math.max(this.top, this.pk)), peakAt: i0 / 10, over: this.over, overN: this.over.reduce((n, o) => n + o.n, 0), same: this.ch < 2 || this.dif <= this.sum * 1e-4, ch: this.ch, S, loud, jumps };
  }
}
const isMp3 = f => /\.mp3$/i.test(f.name) || /mpeg|mp3/i.test(f.type), rest = () => new Promise(r => setTimeout(r));
const decode = (c, a) => new Promise((ok, no) => { const p = c.decodeAudioData(a, ok, e => no(e || Error("decode"))); p?.catch?.(no); });
/* a long mp3 is opened piece by piece, so a small phone can check a whole service */
export async function measure(file, step = () => {}) {
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, size = file.size, small = (navigator.deviceMemory || 4) <= 4; let m = null, note = "";
  const eat = async (b, skip) => { m ||= new Meter(b.sampleRate, Math.min(2, b.numberOfChannels)); if (Math.min(2, b.numberOfChannels) !== m.ch) return; const from = skip ? Math.min(b.length, Math.round(b.sampleRate * .08)) : 0; if (skip) m.at += from; for (let i = from; i < b.length; i += 441e3) { m.add(b, i, Math.min(b.length, i + 441e3)); await rest(); } };
  if (isMp3(file)) { const cut = small ? 8e5 : 16e5; for (let a = 0; a < size; a += cut) { step(a / size); let b = null; try { b = await decode(new O(1, 1, 44100), await file.slice(a, Math.min(size, a + cut)).arrayBuffer()); } catch (e) { if (!a && size <= cut) throw e; if (!a) { m = null; break; } } if (b) await eat(b, a > 0); } if (m) { step(1); return { ...m.end(), mp3: true, note }; } }
  if (size > (small ? 6e7 : 25e7)) throw Object.assign(Error("big"), { big: true }); step(.1); const sec = await new Promise(r => { const a = new Audio(), u = URL.createObjectURL(file), done = v => { URL.revokeObjectURL(u); r(v); }; a.preload = "metadata"; a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0); a.onerror = () => done(0); setTimeout(() => done(0), 5000); a.src = u; });
  if (sec > (small ? 1800 : 5400)) throw Object.assign(Error("long"), { big: true }); const b = await decode(new O(1, 1, small && sec > 600 ? 24000 : 44100), await file.arrayBuffer()); step(.6); await eat(b, false); step(1); return { ...m.end(), mp3: false, note };
}
