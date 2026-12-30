/* Kiswahili without internet, first half. It hears the preacher on this computer: sound goes in, words come out. Nothing leaves the computer.
   Speech program: Omnilingual ASR CTC 300M by Meta (Apache 2.0), int8 file by the k2-fsa project. Runner: ONNX Runtime Web by Microsoft (MIT).
   It lives in the hidden page music-director/ear-box.html, which is closed off from other sites so that several threads may work together. */
import { prepare, read, mend } from "./jwt-ear-words.js";
import { hear } from "./jwt-verse-ear.js";
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/", RUN = ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs"];
const PART = 20971520, FILES = [{ id: "runner", url: ORT + "ort-wasm-simd-threaded.wasm", sha: "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d", size: 14848852 }], MODEL = { id: "ear-sw-1", url: "https://raw.githubusercontent.com/memejumo-code/JWT-TAG-JRC/80170352679d6512ceb7e0b0b4088547a443e50c/ear.part", size: 365352120, sums: "250cba4d9de1973a330d79014e70ddc37520449656e4c50ecc9e9a18cb43fc4c e8f33e70b63289263fa3afde9488b3074ca8d4f48a5f06822996bf75dec2620f 241e7eef5cbe38cc425f403d80faf75147514b50db1b177305a59803c2624ca0 b0efc5b0fc7309166a57d9eddf3eeb0c9987c230c8bbfb00833a3256d92cbfff f84a8de419fc5fbad55573e904ebe76daa0fba918efddb2f0e13818154f5f500 f0eb00e2460e7aa540850b94b2b6cf3a5ac11c9a7205c2b310b62c2cb8235eab 39467b85c8a4bbea1f3e547baf72e2884354b186085b80b28c4d0068e398e25b d326d376a96580eca61bfc42f3e32c1da3f12bb51bc0a7f3a9037ad8c71d7c01 573fecb1569b48df2c4476e0341df116d3a37332d947664aebd869738bf6b45f a8226187560653dd2ab329ca9a8a3f2e1695c12eea8402563635f84870688957 f869d6947e5407a86ce2b08812e85522667370124be574311e99b656b825d4fb cdb23ab633a2120dad2a5447599af8193a7715e40a7ff164deae34b1dad4c1a7 c2487eb4c519dcf19b7e6d088ad683a150811ea3f4918db0b6de4d09be6621df 5dcbc9c48350a85c2b3ecf2e48c78019cf0b930491b334fcdbfc197537cc48ab 50d6ed29107ab7fb1d06acb651d20a5cf17979133945d745a315df2404b102d3 7b13b166cbc6422751d56e76011e26280f9b7e425932261cf9c1be58a65aebca 5bc96d4c42ee7cf031cce12e2488473ee95efe3649b844e1b9069f46d9435b0c 540fc26df58fdbbb03ebf6a329cfbc09dbf54769ebece26f3550d5ffa716d5fc".split(" ") };
export const TOTAL = MODEL.size + FILES[0].size;
let port = null, session = null, ort = null, G = null, bible = null, map = null, A = null, stop = null;
/* the same store as the song separation, so the runner is kept once */
let dbp = null; const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open("jwt_parts_v1", 1); r.onupgradeneeded = () => { r.result.createObjectStore("files", { keyPath: "id" }); r.result.createObjectStore("parts", { keyPath: "id" }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; });
const act = (mode, f) => db().then(D => new Promise((ok, no) => { const t = D.transaction("files", mode), q = f(t.objectStore("files")); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || Error("storage")); }));
const hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join(""), n2 = k => String(k).padStart(2, "0"), piece = k => MODEL.id + "/" + n2(k), say = m => port.postMessage(m);
const keys = () => act("readonly", o => o.getAllKeys()), have = async () => { const K = new Set(await keys()); return MODEL.sums.filter((_, k) => K.has(piece(k))).length; };
async function ready() { const K = new Set(await keys()); if (!K.has("runner") || !MODEL.sums.every((_, k) => K.has(piece(k)))) return false; const c = await caches.open("jwt-extra-v1"); for (const f of RUN) if (!await c.match(ORT + f)) return false; return true; }

/* ---------- once, with internet: 380 MB in pieces. A piece that arrived stays, so a cut connection goes on where it stopped ---------- */
async function get() {
  stop = new AbortController(); const c = await caches.open("jwt-extra-v1"); for (const f of RUN) if (!await c.match(ORT + f)) await c.add(ORT + f);
  const K = new Set(await keys()), L = [...FILES.map(f => ({ id: f.id, url: f.url, size: f.size, sha: f.sha })), ...MODEL.sums.map((sha, k) => ({ id: piece(k), url: MODEL.url + n2(k), sha, size: Math.min(PART, MODEL.size - k * PART) }))]; let done = 0, told = 0;
  for (const f of L) { if (K.has(f.id)) { done += f.size; continue; }
    for (let go = 0; ; go++) try { const r = await fetch(f.url, { signal: stop.signal }); if (!r.ok) throw Error("download " + r.status); const b = new Uint8Array(f.size), rd = r.body.getReader(); let n = 0; for (;;) { const { done: end, value } = await rd.read(); if (end) break; if (n + value.length > f.size) throw Error("size"); b.set(value, n); n += value.length; if (Date.now() - told > 300) { told = Date.now(); say({ part: (done + n) / TOTAL }); } }
      if (n !== f.size || await hex(b) !== f.sha) throw Error("check"); await act("readwrite", o => o.put({ id: f.id, sha: f.sha, data: b.buffer })); break; } catch (e) { if (stop.signal.aborted || go > 3 || /quota|storage/i.test(e.name + e.message)) throw e; await new Promise(ok => setTimeout(ok, 1500 * (go + 1))); }
    done += f.size; say({ part: done / TOTAL }); }
  stop = null;
}
async function forget() { for (let k = 0; k < MODEL.sums.length; k++) await act("readwrite", o => o.delete(piece(k))); session?.release?.(); session = null; }

/* ---------- waking up ---------- */
let waking = null; const wake = () => waking ||= (async () => {
  if (session) return; const run = (await act("readonly", o => o.get("runner"))).data; let all = new Uint8Array(MODEL.size); for (let k = 0; k < MODEL.sums.length; k++) all.set(new Uint8Array((await act("readonly", o => o.get(piece(k)))).data), k * PART);
  ort = await import(ORT + RUN[0]); const threads = self.crossOriginIsolated ? Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 2) - 1)) : 1; ort.env.wasm.numThreads = threads; ort.env.wasm.wasmPaths = ORT; ort.env.wasm.wasmBinary = run; ort.env.logLevel = "error";
  session = await ort.InferenceSession.create(all, { executionProviders: ["wasm"], enableMemPattern: false }); all = null; let t = 0; for (let k = 0; k < 2; k++) { t = performance.now(); await session.run({ x: new ort.Tensor("float32", new Float32Array(32000), [1, 32000]) }); } return { threads, speed: (performance.now() - t) / 2000 };
})().finally(() => waking = null);
/* the letters of the program that Kiswahili needs, by their place in its list */
const LETTERS = {space: 4, abc: {"a": 9499, "b": 7565, "c": 5943, "d": 1133, "e": 9346, "f": 3222, "g": 4588, "h": 113, "i": 4328, "j": 3500, "k": 7020, "l": 1875, "m": 910, "n": 2356, "o": 8749, "p": 5809, "q": 8595, "r": 6712, "s": 7076, "t": 2226, "u": 4685, "v": 8868, "w": 4618, "x": 7327, "y": 8131, "z": 4556, "'": 8098}};
A = ["", "|", ...Object.keys(LETTERS.abc)]; map = [0, LETTERS.space, ...Object.values(LETTERS.abc)];

async function listen(x) {
  let m = 0, v = 0; for (const a of x) m += a; m /= x.length; for (const a of x) v += (a - m) ** 2; v = Math.sqrt(v / x.length + 1e-5); const z = new Float32Array(x.length); for (let i = 0; i < x.length; i++) z[i] = (x[i] - m) / v;
  const o = (await session.run({ x: new ort.Tensor("float32", z, [1, z.length]) })); const T = o[session.outputNames[0]], [, F, V] = T.dims, D = T.data, P = new Float32Array(F * A.length);
  for (let t = 0; t < F; t++) { const at = t * V; let top = -Infinity; for (let i = 0; i < V; i++) if (D[at + i] > top) top = D[at + i]; let sum = 0; for (let i = 0; i < V; i++) { const d = D[at + i] - top; if (d > -20) sum += Math.exp(d); } const l = top + Math.log(sum); for (let i = 0; i < A.length; i++) P[t * A.length + i] = D[at + map[i]] - l; } T.dispose?.();
  const r = read(P, F, A, G); if (!r.text || r.fit > .5 || r.letters < 3) return { text: "", plain: r.plain, fit: r.fit }; const f = mend(r.text, bible, s => hear(s, bible.books, null).some(q => q.v)); return { text: f.text, near: f.near, plain: r.plain, fit: r.fit };
}
let line = Promise.resolve();
async function on({ data: d }) { try {
  if (d.k === "state") say({ re: d.id, ready: await ready(), have: await have() / MODEL.sums.length, size: TOTAL });
  else if (d.k === "get") { await get(); say({ re: d.id, ok: true }); } else if (d.k === "halt") stop?.abort(); else if (d.k === "forget") { await forget(); say({ re: d.id, ok: true }); }
  else if (d.k === "words") { bible = d.bible; G = prepare(d.bible, d.english); say({ re: d.id, ok: true }); } else if (d.k === "wake") say({ re: d.id, ok: true, ...await wake() });
  else if (d.k === "hear") { line = line.then(async () => { const t = performance.now(); try { await wake(); say({ re: d.id, ...await listen(d.x), ms: performance.now() - t }); } catch (e) { say({ re: d.id, error: String(e?.message || e) }); } }); }
} catch (e) { say({ re: d.id, error: String(e?.name === "AbortError" ? "stopped" : e?.message || e) }); } }
onmessage = e => { if (e.data?.port) { port = e.data.port; port.onmessage = on; } };
