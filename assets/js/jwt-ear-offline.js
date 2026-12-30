/* Hearing the preacher without internet, the side of the projector desk. It cuts his speech at the pauses and hands each piece to the speech program,
   which runs beside the desk in a hidden page (music-director/ear-box.html). Only for computers. */
let frame = null, port = null, opening = null, n = 0, given = false, awake = null; const wait = new Map;
function open() { return opening ||= new Promise((ok, no) => { const late = setTimeout(() => fail("late"), 20000), fail = e => { clearTimeout(late); opening = null; frame?.remove(); frame = null; no(Error(e)); };
  const got = e => { if (e.source !== frame?.contentWindow || e.origin !== location.origin) return; if (e.data.earBroken) { for (const w of wait.values()) w.no(Error(e.data.earBroken)); wait.clear(); return fail(e.data.earBroken); } if (!e.data.earBox) return; clearTimeout(late); const c = new MessageChannel; port = c.port1; port.onmessage = m => { const d = m.data; if (d.part !== undefined) return onPart?.(d.part); const w = wait.get(d.re); wait.delete(d.re); d.error ? w?.no(Error(d.error)) : w?.ok(d); }; frame.contentWindow.postMessage("port", location.origin, [c.port2]); ok(); };
  addEventListener("message", got); frame = Object.assign(document.createElement("iframe"), { src: "ear-box.html", hidden: true, title: "", tabIndex: -1 }); frame.setAttribute("aria-hidden", "true"); document.body.append(frame); }); }
let onPart = null; const ask = async (k, x = {}, move = []) => { await open(); const id = ++n; return new Promise((ok, no) => { wait.set(id, { ok, no }); port.postMessage({ k, id, ...x }, move); }); };
export const can = !/Android|iPhone|iPad/i.test(navigator.userAgent) && typeof AudioWorkletNode === "function" && typeof WebAssembly === "object" && !!crypto.subtle && (navigator.deviceMemory || 4) >= 4;
export const state = () => ask("state");
export async function get(f) { onPart = f; try { navigator.storage?.persist?.(); const e = await navigator.storage?.estimate?.(); if (e && e.quota - e.usage < 6e8) throw Error("room"); await ask("get"); } finally { onPart = null; } }
export const halt = () => port?.postMessage({ k: "halt" }), forget = async () => { await stop(); await ask("forget"); awake = null; };
/* words: the Kiswahili Bible, which guides the hearing. Afterwards the program is awake and answers at once */
export function warm(sw, en) { return awake ||= (async () => { if (!given) { const small = r => r && { books: Object.fromEntries(Object.entries(r.books).map(([k, b]) => [k, { name: b.name, chapters: b.chapters }])) }; await ask("words", { bible: small(sw), english: small(en) }); given = true; } return ask("wake"); })().catch(e => { awake = null; throw e; }); }

/* ---------- cutting at the pauses ---------- */
const R = 16000, B = 800; /* one block is a twentieth of a second */
export function cutter(send) { let q = [], loud = [], quiet = 0, talk = 0, floor = [];
  const flush = (upto, rest = 0) => { const L = q.slice(0, upto), keep = q.slice(upto - rest), kl = loud.slice(upto - rest), said = talk; q = keep; loud = kl; quiet = 0; talk = 0; if (said >= 5) { const x = new Float32Array(L.length * B); L.forEach((b, i) => x.set(b, i * B)); send(x); } };
  return { push(b) { let e = 0; for (const v of b) e += v * v; e = Math.sqrt(e / b.length); floor.push(e); if (floor.length > 200) floor.shift(); const s = [...floor].sort((x, y) => x - y), low = s[s.length * .1 | 0], high = s[s.length * .9 | 0], line = Math.max(.0015, Math.min(low * 2.2, low + (high - low) * .3)); const on = e > line; q.push(b); loud.push(e);
      if (on) { talk++; quiet = 0; } else quiet++; if (!talk && q.length > 6) { q.splice(0, q.length - 6); loud.splice(0, loud.length - 6); return; }
      /* a pause of a third of a second ends a piece; without one, it is cut at the quietest place after seven seconds */
      if (quiet >= 7 && q.length >= 24 || quiet >= 16) flush(q.length); else if (q.length >= 150) { let at = 110; for (let i = 100; i < 146; i++) if (loud[i] < loud[at]) at = i; const t = talk; flush(at + 1, 2); talk = Math.max(1, Math.round(t * q.length / 150)); } },
    end() { if (q.length > 10) flush(q.length); } }; }

let ctx = null, tap = null, src = null, run = 0, busy = 0;
export async function start(stream, say, slow) { await stop(); const me = ++run; ctx = new AudioContext({ sampleRate: R }); await ctx.audioWorklet.addModule(new URL("jwt-ear-tap.js", import.meta.url)); if (me !== run) return; ctx.resume(); src = ctx.createMediaStreamSource(stream); tap = new AudioWorkletNode(ctx, "jwt-tap", { numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" }); busy = 0;
  const cut = cutter(async x => { if (busy > 2) return slow?.(); /* never fall behind the preacher */ busy++; try { const r = await ask("hear", { x }, [x.buffer]); if (me === run) say(r); } catch (e) { if (me === run) say({ error: e.message }); } finally { busy--; } }); tap.port.onmessage = e => { if (me === run) cut.push(e.data); }; src.connect(tap); }
export async function stop() { run++; try { src?.disconnect(); tap?.disconnect(); await ctx?.close(); } catch {} ctx = src = tap = null; }
