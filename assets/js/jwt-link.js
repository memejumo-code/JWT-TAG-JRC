/* The direct line between a phone and the projector computer. The two find each other once through the database, which needs internet for a moment.
   After that slides and files go straight from one to the other over the same Wi-Fi or hotspot, and go on when the internet is gone. */
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const SET = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] }, PIECE = 32768, FULL = 1 << 20;
export const MOST = 200e6, able = typeof RTCPeerConnection === "function";
/* all the ways to reach this device, in one text. After three seconds it goes with what is known */
const whole = pc => new Promise(ok => { const t = setTimeout(done, 3000); function done() { clearTimeout(t); pc.removeEventListener("icegatheringstatechange", see); ok(pc.localDescription.sdp); } function see() { if (pc.iceGatheringState === "complete") done(); } if (pc.iceGatheringState === "complete") return done(); pc.addEventListener("icegatheringstatechange", see); });

/* both sides: words as JSON on one line, files on a second one */
function line(pc, talk, files, on) {
  let up = false, over = false, late = 0, job = null, coming = null;
  const L = { get open() { return up && talk.readyState === "open"; }, say(o) { if (!L.open || talk.bufferedAmount > FULL) return false; try { talk.send(JSON.stringify(o)); return true; } catch { return false; } }, close,
    /* a file goes in pieces, never faster than the other side takes it */
    async send(file, id, part) { if (!L.open || files.readyState !== "open") throw Error("gone"); let stop = false; job = { stop: () => { stop = true; } }; files.bufferedAmountLowThreshold = FULL / 2;
      try { files.send(JSON.stringify({ id, name: file.name, type: file.type, size: file.size })); for (let at = 0; at < file.size; at += PIECE) { if (stop || !L.open) throw Error("gone"); if (files.bufferedAmount > FULL) await new Promise((ok, no) => { const t = setTimeout(() => no(Error("gone")), 20000); files.onbufferedamountlow = () => { clearTimeout(t); ok(); }; }); files.send(await file.slice(at, at + PIECE).arrayBuffer()); part?.(Math.min(1, (at + PIECE) / file.size)); } } finally { job = null; } } };
  function close() { if (over) return; over = true; up = false; clearTimeout(late); job?.stop(); try { pc.close(); } catch {} on.gone?.(); }
  files.binaryType = "arraybuffer";
  const ready = () => { if (!up && !over && talk.readyState === "open" && files.readyState === "open") { up = true; on.up?.(L); } };
  talk.onopen = files.onopen = ready; talk.onclose = files.onclose = close; talk.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } on.word?.(m, L); };
  files.onmessage = e => { if (typeof e.data === "string") { const h = JSON.parse(e.data); coming = h.size > 0 && h.size <= MOST ? { ...h, n: 0, P: [] } : null; if (coming) on.part?.(coming, L); return; } if (!coming) return; coming.P.push(e.data); coming.n += e.data.byteLength; if (coming.n >= coming.size) { const c = coming; coming = null; on.file?.(new File(c.P, String(c.name || "file").slice(0, 160), { type: String(c.type || "") }), c.id, L); } else on.part?.(coming, L); };
  /* a short gap in the Wi-Fi heals by itself. After twelve seconds the line counts as gone */
  pc.onconnectionstatechange = () => { clearTimeout(late); if (pc.connectionState === "failed" || pc.connectionState === "closed") close(); else if (pc.connectionState === "disconnected") late = setTimeout(close, 12000); };
  ready(); return L;
}

/* the phone calls */
export async function call(db, desk, me, on) {
  const pc = new RTCPeerConnection(SET), L = line(pc, pc.createDataChannel("talk"), pc.createDataChannel("files"), { ...on, up: l => { end(); on.up?.(l); }, gone: () => { end(); on.gone?.(); } });
  let ref = null, off = null, t = 0; function end() { clearTimeout(t); off?.(); off = null; if (ref) deleteDoc(ref).catch(() => {}); ref = null; }
  try { await pc.setLocalDescription(await pc.createOffer()); const offer = await whole(pc);
    ref = await addDoc(collection(db, "desks", desk, "link"), { by: me.uid, byName: me.name, offer, at: serverTimestamp() }); t = setTimeout(L.close, 25000); let took = false;
    off = onSnapshot(ref, s => { const a = s.data()?.answer; if (a && !took) { took = true; pc.setRemoteDescription({ type: "answer", sdp: a }).catch(L.close); } }, L.close); } catch (e) { L.close(); throw e; }
  return L;
}
/* the computer answers whoever may call. The rules of the database let only the leaders and the projector team write a call */
export function answer(db, desk, on) {
  const lines = new Set, seen = new Set, born = Date.now();
  const off = onSnapshot(collection(db, "desks", desk, "link"), s => s.docChanges().forEach(async c => { const d = c.doc, v = d.data(); if (c.type !== "added" || seen.has(d.id)) return; seen.add(d.id); if (v.answer || (v.at?.toMillis?.() || born) < born - 60000) return deleteDoc(d.ref).catch(() => {});
    const pc = new RTCPeerConnection(SET), H = {}; pc.ondatachannel = e => { H[e.channel.label] = e.channel; if (H.talk && H.files && !H.L) { const who = { uid: v.by, name: v.byName }; H.L = line(pc, H.talk, H.files, { up: l => { lines.add(l); on.up?.(l, who); }, gone: () => { lines.delete(H.L); on.gone?.(who); }, word: (m, l) => on.word?.(m, l, who), part: on.part, file: (f, id, l) => on.file?.(f, id, l, who) }); } };
    setTimeout(() => { if (!H.L) pc.close(); }, 30000);
    try { await pc.setRemoteDescription({ type: "offer", sdp: v.offer }); await pc.setLocalDescription(await pc.createAnswer()); await updateDoc(doc(db, "desks", desk, "link", d.id), { answer: await whole(pc) }); } catch (e) { console.warn("Direct line:", e?.message); pc.close(); } }), () => {});
  return { all: o => lines.forEach(l => l.say(o)), get n() { return lines.size; }, stop() { off(); [...lines].forEach(l => l.close()); } };
}
