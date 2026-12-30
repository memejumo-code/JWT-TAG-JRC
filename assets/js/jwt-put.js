/* An approved song goes into the service on the calendar. Session, My service and Service Day all read it from there,
   so nobody writes a song twice. Service Songs and Session use this one file. */
import { db } from "../../firebase-config.js";
import { collection, doc, writeBatch, addDoc, arrayUnion, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { esc, sheet, title, short, today, save } from "./jwt-days.js";
import * as R from "./jwt-song-rules.js";
const T = (en, sw) => window.JWTLang?.now === "sw" ? sw : en;
export const same = (a, b) => !!a.songId && a.songId === b.songId || R.keyOf(a.title) === R.keyOf(b.title);
export const inDay = (p, d) => (d?.songs || []).some(s => p.id && s.from === p.id || same(s, p));
/* the services for which this song was brought. Two services on one Sunday give two */
const on = p => p.status === "added" && p.serviceOn || p.serviceDate || "";
export const daysOf = (p, days) => p.dayId ? days.filter(d => d.id === p.dayId) : on(p) ? days.filter(d => d.date === on(p)) : [];
/* a yes was given, the day is still to come, and the song stands in no service. Before version 137 such songs went to the planner of one device only */
export const homeless = (p, days) => ["approved", "added"].includes(p.status) && !placed(p, days) && (!on(p) || on(p) >= today());
export const placed = (p, days) => (on(p) ? daysOf(p, days) : days).some(d => inDay(p, d));
/* when one date has two services, the leader says which one, once for all the songs */
export const which = L => L.length < 2 ? Promise.resolve(L[0] || null) : new Promise(f => { let v = null; const s = sheet(T("Which service?", "Ibada gani?"), `<p>${T("There are two services on this day.", "Siku hii ina ibada mbili.")}</p><div class="pt-which">${L.map((d, i) => `<button type="button" data-w="${i}">${esc(title(d))}<small>${esc(short(d.date) + (d.time ? ", " + d.time : ""))}</small></button>`).join("")}</div>`); s.querySelector(".pt-which").onclick = e => { const b = e.target.closest("[data-w]"); if (b) { v = L[+b.dataset.w]; s.close(); } }; s.addEventListener("close", () => f(v)); });
/* b: a batch that is open already. p: a proposal, or a song that the leader chose directly */
export function into(b, p, d, who, lib = []) {
  R.place(b, p.title, d.date, who); R.mark(b, p.title, d.date, who); if (inDay(p, d)) return;
  const l = lib.find(s => s.id === p.songId), x = { ...(p.id ? { from: p.id } : {}), songId: p.songId || "", title: String(p.title).slice(0, 120), key: p.key || l?.key || "", part: p.part || "", ...(/^https:\/\//.test(p.link || "") ? { link: String(p.link).slice(0, 320) } : {}) };
  b.update(doc(db, "worshipDays", d.id), { songs: arrayUnion(x) }); d.songs = [...(d.songs || []), x];
}
/* one song into the service, and its proposal says so */
export async function put(p, d, who, lib) {
  const c = R.check(p.title, d.date, true); if (R.stops(c)) return { stopped: R.words(c) };
  const b = writeBatch(db), was = d.songs; into(b, p, d, who, lib);
  if (p.id && !p.dayId && p.status !== "added") b.update(doc(db, "songProposals", p.id), { status: "added", serviceTitle: title(d).slice(0, 120), serviceOn: d.date, reviewedBy: who.uid, reviewedByName: who.name.slice(0, 80), reviewedAt: serverTimestamp() });
  try { await save(b.commit()); } catch (e) { d.songs = was; throw e; } return { ok: true };
}
/* out of the service again. The proposal goes back to the approved songs */
export async function out(s, d, who, p) {
  const b = writeBatch(db), L = (d.songs || []).filter(x => !(x === s || s.from && x.from === s.from || same(x, s))); b.update(doc(db, "worshipDays", d.id), { songs: L }); if (d.date >= today()) R.mark(b, s.title, d.date, who, true);
  if (p?.status === "added") b.update(doc(db, "songProposals", p.id), { status: "approved", serviceTitle: "", serviceOn: "", reviewedBy: who.uid, reviewedByName: who.name.slice(0, 80), reviewedAt: serverTimestamp() });
  await save(b.commit()); d.songs = L;
}
export async function newDay({ date, kind, name }, who) { const v = { date, time: "", kind, title: kind === "other" ? name : "", place: "", note: "", slots: [], leaderUids: [], answers: {}, songs: [], by: who.uid, byName: who.name.slice(0, 80) }, r = await addDoc(collection(db, "worshipDays"), { ...v, at: serverTimestamp() }); return { id: r.id, ...v }; }
/* how many songs wait in the list on this device for a day, not sent yet */
export const waiting = (uid, date) => { try { const S = JSON.parse(localStorage.getItem("jwt_service_list:" + uid)); return S?.date === date ? Object.values(S.songs).reduce((n, L) => n + L.length, 0) : 0; } catch { return 0; } };
