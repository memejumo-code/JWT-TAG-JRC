/* Kiswahili without internet, second half. The speech program (jwt-ear-worker.js) says for every moment how much it sounds like each letter.
   Here those letters become words: words of the Kiswahili Bible, names of books and numbers are preferred, and any other word may still be written as it sounds.
   No screen, no microphone. prepare(bible) once, then read(letters, frames). */
const U = "moja mbili tatu nne tano sita saba nane tisa".split(" "), D = "kumi ishirini thelathini arobaini hamsini sitini sabini themanini tisini".split(" ");
export const spell = n => n >= 100 ? "mia " + U[(n / 100 | 0) - 1] + (n % 100 ? " na " + spell(n % 100) : "") : n < 10 ? U[n - 1] : D[(n / 10 | 0) - 1] + (n % 10 ? " na " + U[n % 10 - 1] : "");
const EU = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), ED = "twenty thirty forty fifty sixty seventy eighty ninety".split(" "), count = n => n >= 100 ? "one hundred" + (n % 100 ? " " + count(n % 100) : "") : n < 20 ? EU[n - 1] : ED[(n / 10 | 0) - 2] + (n % 10 ? " " + EU[n % 10 - 1] : "");
const words = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2019\u2018`]/g, "'").match(/[a-z']+/g) || [];
/* what people say around a verse, and other words of a sermon that a Bible does not have */
const SAY = "tufungue|fungua|fungueni|tusome|soma|someni|tunasoma|nasoma|katika|kutoka|kitabu cha|waraka wa|injili ya|neno la mungu katika|biblia inasema katika|turudi|twende|naomba tufungue".split("|"), MORE = "wapendwa ndugu zangu kanisa kanisani ibada jumapili asante sana karibu karibuni amina haleluya bwana asifiwe mchungaji maombi leo asubuhi jioni simu gari magari watoto shule kazi nyumbani darasani mambo sawa kweli kabisa kwahiyo halafu basi lakini sasa hapa pale tuko niko uko yuko mko wako tuna nina una ana mna wana tumekuja tunaomba naomba tunashukuru nashukuru karibuni familia ndoa pesa biashara hospitali daktari serikali tanzania dar es salaam mkutano kwaya wimbo nyimbo sadaka zaka vijana wanawake wanaume mama baba kaka dada mstari mistari sura aya fungu biblia agano jipya kale".split(" ");

export function prepare(bible, english = null) {
  const id = new Map([["<s>", 0]]), uni = [0], bi = new Map, next = [new Map], end = [0]; let total = 0;
  const wid = w => { let k = id.get(w); if (k === undefined) { k = id.size; id.set(w, k); uni.push(0); let n = 0; for (const c of w) { let m = next[n].get(c); if (m === undefined) { m = next.length; next.push(new Map); end.push(0); next[n].set(c, m); } n = m; } end[n] = k; } return k; };
  const learn = (L, k = 1) => { if (!L.length) return; let p = 0; uni[0] += k; total += k; for (const w of L) { const i = wid(w); uni[i] += k; total += k; const q = p * 65536 + i; bi.set(q, (bi.get(q) || 0) + k); p = i; } };
  for (const b of Object.values(bible.books)) for (const c in b.chapters) for (const v in b.chapters[c]) learn(words(b.chapters[c][v]));
  let r = 7; const rnd = n => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648 * n | 0, first = n => n === 1 ? "kwanza" : spell(n);
  for (const b of Object.values(bible.books)) {
    const m = /^(\d)\s*(.+)$/.exec(b.name), plain = m ? m[2] : b.name, C = Object.keys(b.chapters).length;
    const n = plain; for (let i = 0; i < 160; i++) { const a = 1 + rnd(C), v = 1 + rnd(Object.keys(b.chapters[a] || { 1: 1 }).length), s = i % 4 ? SAY[rnd(SAY.length)] + " " : "", q = n + (m ? " wa " + ["kwanza", "pili", "tatu"][m[1] - 1] : ""), w = rnd(5);
      learn(words(s + q + (w === 0 ? ` sura ya ${first(a)} mstari wa ${first(v)}` : w === 1 ? ` ${spell(a)} mstari wa ${first(v)}` : w === 2 ? ` ${spell(a)} ${spell(v)}` : w === 3 ? ` ya ${first(a)} mstari wa ${first(v)}` : ` mlango wa ${first(a)} mstari wa ${first(v)} hadi wa ${first(v + 1 + rnd(6))}`))); } }
  for (const w of MORE) learn([w], 12);
  /* he may name a verse in English in the middle of his Kiswahili */
  if (english) for (const b of Object.values(english.books)) { const m = /^(\d)\s*(.+)$/.exec(b.name), n = (m ? ["first", "second", "third"][m[1] - 1] + " " : "") + (m ? m[2] : b.name), C = Object.keys(b.chapters).length; for (let i = 0; i < 40; i++) { const a = 1 + rnd(C), v = 1 + rnd(Object.keys(b.chapters[a] || { 1: 1 }).length); learn(words((i % 3 ? "" : "the book of ") + n + (i % 2 ? ` chapter ${count(a)} verse ${count(v)}` : ` ${count(a)} ${count(v)}`))); } }
  const LU = uni.map(n => .25 * n / total);
  return { id, list: [...id.keys()], next, end, lm: (p, w) => Math.log((uni[p] && p >= 0 ? .75 * (bi.get(p * 65536 + w) || 0) / uni[p] : 0) + LU[w]) };
}

const add = (a, b) => a === -Infinity ? b : b === -Infinity ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));
/* P: frames x A.length numbers, the logarithm of each chance. A: "" for silence, "|" between words, then the letters.
   gives text (guided), plain (as it sounds), fit: how much the guiding had to bend what was heard, for one letter. Near 0 is good */
export function read(P, frames, A, G, { W = 40, alpha = .75, word = 1.8, out = -2, letter = -1.3 } = {}) {
  const K = A.length; let beam = new Map([["", { b: 0, n: -Infinity, s: 0, L: null, w: 0, node: 0, pt: "", last: "", k: 0 }]]), plain = "", was = -1, best = 0, letters = 0; const n3 = new Uint8Array(9), pool = [];
  for (let t = 0; t < frames; t++) {
    const o = t * K; let top = 0; for (let i = 1; i < K; i++) if (P[o + i] > P[o + top]) top = i; best += P[o + top]; if (top !== was && top) { plain += A[top] === "|" ? " " : A[top]; if (top > 1) letters++; } was = top;
    const I = []; for (let i = 0; i < K; i++) if (P[o + i] > -8) I.push(i); I.sort((a, b) => P[o + b] - P[o + a]); I.length = Math.min(I.length, 8); const space = Math.max(P[o + 1], -4), N = new Map;
    const put = (key, from, b, n, s, L, w, node, pt, last, k) => { const x = N.get(key); if (x) { x.b = add(x.b, b); x.n = add(x.n, n); } else N.set(key, { b, n, s, L, w, node, pt, last, k }); };
    for (const [key, x] of beam) { const all = add(x.b, x.n); put(key, x, all + P[o], -Infinity, x.s, x.L, x.w, x.node, x.pt, x.last, x.k);
      for (const i of I) { if (!i) continue; const c = A[i]; if (c === "|") { if (!x.pt && x.L) put(key, x, -Infinity, all + P[o + 1], x.s, x.L, x.w, x.node, x.pt, "", x.k); else if (x.node < 0 && x.pt.length > 1) { /* a word that is in no list ends where he pauses */ const L = { w: x.pt, p: x.L }; put(x.k + "~" + x.pt + "/", x, -Infinity, all + P[o + 1], x.s + word, L, -1, 0, "", "", x.k + "~" + x.pt); } continue; }
        if (c === x.last && x.pt) put(key, x, -Infinity, x.n + P[o + i], x.s, x.L, x.w, x.node, x.pt, x.last, x.k); const base = c === x.last && x.pt ? x.b : all; if (base === -Infinity) continue; const to = x.node >= 0 ? G.next[x.node].get(c) : undefined, pt = x.pt + c;
        put(x.k + "/" + (to === undefined ? "!" : "") + pt, x, -Infinity, base + P[o + i], x.s + (to === undefined ? (x.node >= 0 ? out + letter * x.pt.length : 0) + letter : 0), x.L, x.w, to === undefined ? -1 : to, pt, c, x.k); }
      const e = x.node > 0 && G.end[x.node]; if (e) { /* he does not pause between words, so a known word may end anywhere */ const k = x.k + "~" + e; put(k + "/", x, -Infinity, all + space, x.s + alpha * G.lm(x.w, e) + word, { w: e, p: x.L }, e, 0, "", "", k); } }
    pool.length = 0; for (const e of N) { const x = e[1]; x.z = add(x.b, x.n) + x.s; pool.push(e); } pool.sort((a, b) => b[1].z - a[1].z); if (pool.length > W) pool.length = W; beam = new Map(pool); }
  let win = null, top = -Infinity, L = null; for (const x of beam.values()) { let z = add(x.b, x.n) + x.s, l = x.L; const e = x.node > 0 && G.end[x.node]; if (e) { z += alpha * G.lm(x.w, e) + word; l = { w: e, p: l }; } else if (x.pt) { z += x.node < 0 ? 0 : out; l = { w: x.pt, p: l }; } if (z > top) { top = z; win = x; L = l; } }
  const T = []; for (; L; L = L.p) T.unshift(typeof L.w === "number" ? G.list[L.w] : L.w); const sound = win ? add(win.b, win.n) : -1e9;
  return { text: T.join(" "), plain: plain.trim(), fit: letters ? (best - sound) / letters : 9, clear: frames ? best / frames : -9, letters };
}

/* A book name is the hardest word for the ear: "rusu" for Ruthu, "wa balati ya" for Wagalatia. When a chapter and a verse stand clearly around it, the nearest book is taken. near: true says that it was guessed, so it is only asked */
const NUM = new Set([...U, ...D, "kwanza", "pili", "mia"]), lev = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
const OPEN = new Set("kitabu cha tufungue tufungueni fungua fungueni tusome soma someni tunasoma nasoma katika waraka injili naomba biblia inasema".split(" "));
export function mend(text, bible, hears) {
  let T = text.split(" ").filter(Boolean), near = false; if (T.length < 3) return { text, near };
  /* a number that lost its ends */
  T = T.map((w, i) => { const b = T[i - 1], n = ["ya", "wa", "na"].includes(b) && (["sura", "mstari", "mlango"].includes(T[i - 2]) || D.includes(T[i - 2])) || NUM.has(b); if (!n || NUM.has(w)) return w; const m = { ni: "nne", ne: "nne", nani: "nane", bil: "mbili", bili: "mbili", moj: "moja", sit: "sita", saa: "saba", tis: "tisa", tan: "tano", kum: "kumi" }[w]; if (m) near = true; return m || w; });
  const now = T.join(" "); if (hears(now)) return { text: now, near };
  /* where the numbers begin: "sura ya", or the first number */
  let e = T.findIndex((w, i) => w === "sura" || w === "mlango" || NUM.has(w) && T[i - 1] !== "wa"); if (e < 1 || !T.slice(e).some(w => NUM.has(w))) return { text: now, near };
  let q = e, order = ""; if (T[e - 2] === "wa" && ["kwanza", "pili", "tatu"].includes(T[e - 1])) { order = " wa " + T[e - 1]; q = e - 2; } if (T[q - 1] === "ya" && T[e] !== "ya") q--;
  let from = q; while (from > 0 && q - from < 4 && !OPEN.has(T[from - 1])) from--; if (from === q) return { text: now, near };
  const firm = (T.slice(e).includes("mstari") || T[from - 1] === "cha") && from > 0 && OPEN.has(T[from - 1]); let best = null;
  for (const b of Object.values(bible.books)) { const m = /^\d\s*(.+)$/.exec(b.name); if (!!m !== !!order) continue; const n = (m ? m[1] : b.name).toLowerCase(), N = n.replace(/ /g, ""); for (let k = from; k < q; k++) { const h = T.slice(k, q).join("").replace(/ya$/, x => N.endsWith("ya") ? x : ""), d = lev(h, N) / Math.max(h.length, N.length); if (!best || d < best.d) best = { d, n, k }; } }
  if (!best || best.d > (firm ? .5 : .34)) return { text: now, near };
  return { text: [...T.slice(0, best.k), best.n + order, ...T.slice(e)].join(" "), near: true };
}
