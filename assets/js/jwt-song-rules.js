/* The same song again. A song that was in a service rests before it comes back:
   under 4 weeks it is stopped, at 4 weeks a teacher and the Music Director both agree, from 5 weeks it is free with a reason.
   One service has one song that was used before. The Music Director or the Super Admin may let a song in once, with a reason.
   firestore.rules asks the same questions, so nothing here can be passed by. */
import { db } from "../../firebase-config.js";
import { collection, doc, onSnapshot, query, where, setDoc, addDoc, updateDoc, writeBatch, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { keyOf } from "./jwt-song-key.js";
import { correct } from "./jwt-hymn-names.js";
import { note, save, iso, plus } from "./jwt-days.js";
export { keyOf };
export const ASK = 28, FREE = 35;
let use = {}, slots = {}, repeats = 1, ready = false, on = false; const hear = new Set();
const tell = () => hear.forEach(f => { try { f(); } catch {} });
/* keeps the record fresh on this page. f runs at every change */
export function watch(f) {
  if (f) hear.add(f); if (on) { if (ready) f?.(); return; } on = true;
  onSnapshot(collection(db, "songUse"), s => { use = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); ready = true; tell(); }, () => { on = false; });
  onSnapshot(collection(db, "repeatSlots"), s => { slots = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); tell(); }, () => {});
  onSnapshot(doc(db, "settings", "songRules"), s => { repeats = s.data()?.repeats || 1; tell(); }, () => {});
}
/* every song that was in a service, the newest first */
export const history = () => Object.values(use).filter(u => u?.title && u.lastOn).sort((a, b) => b.lastOn.localeCompare(a.lastOn));
export const limitNow = () => repeats;
const far = (a, b) => Math.round(Math.abs(Date.parse(a + "T12:00Z") - Date.parse(b + "T12:00Z")) / 864e5);
export const nice = d => new Date(d + "T12:00").toLocaleDateString(window.JWTLang?.locale || "en-GB", { weekday: "short", day: "numeric", month: "long" });
export const used = t => !!use[keyOf(t)]?.lastOn;
export const lastOf = t => { const u = use[keyOf(t)], now = iso(new Date()); return u ? (u.days || [u.lastOn]).filter(d => d && d <= now).sort().at(-1) || u.lastOn : ""; };
/* what: new, date, blocked, place, ask, reason, let */
export function check(title, date, own) {
  const k = keyOf(title), u = use[k]; if (!u?.lastOn) return { what: "new" };
  const D = [u.lastOn, u.prevOn].filter(Boolean); if (!date) return { what: "date", last: lastOf(title), free: plus(u.lastOn, FREE) };
  const near = [...D].sort((a, b) => far(a, date) - far(b, date))[0], n = far(near, date), r = { last: near, weeks: Math.floor(n / 7), free: plus(u.lastOn, FREE), may: plus(u.lastOn, ASK) };
  if (u.pass?.on === date) return { ...r, what: "let", why: u.pass.why, who: u.pass.byName };
  if (n === 0) return { ...r, what: own ? "same" : "blocked", same: true }; if (n < ASK) return { ...r, what: "blocked" };
  const s = slots[date]; if (s && !s.keys.includes(k) && s.keys.length >= repeats) return { ...r, what: "place", other: s.titles.join(", ") };
  return { ...r, what: n < FREE ? "ask" : "reason" };
}
export const stops = c => c.what === "blocked" || c.what === "place", needsReason = c => c.what !== "new";
const T = (en, sw) => window.JWTLang?.now === "sw" ? sw : en;
const wk = n => T(n === 1 ? "1 week" : n + " weeks", n === 1 ? "wiki 1" : "wiki " + n);
export function words(c) { const l = c.last && nice(c.last), f = c.free && nice(c.free); switch (c.what) {
  case "new": return T("This song is new for the team.", "Wimbo huu ni mpya kwa timu.");
  case "date": return T(`This song was used on ${l}. Choose the service, so the app can see if it has rested.`, `Wimbo huu ulitumika ${l}. Chagua ibada ili programu ione kama umepumzika.`);
  case "blocked": return c.same ? T("This song is already in that service.", "Wimbo huu tayari uko kwenye ibada hiyo.") : T(`Stopped. It is in the service of ${l}, only ${wk(c.weeks)} away. It is free again from ${f}.`, `Umezuiwa. Uko kwenye ibada ya ${l}, tofauti ya ${wk(c.weeks)} tu. Utaruhusiwa tena kuanzia ${f}.`);
  case "place": return T(`Stopped. This service already has a repeated song: ${c.other}. Bring a new song, or choose another Sunday.`, `Umezuiwa. Ibada hii tayari ina wimbo wa kurudia: ${c.other}. Leta wimbo mpya, au chagua Jumapili nyingine.`);
  case "ask": return T(`Used on ${l}, 4 weeks away. A teacher and the Music Director must both agree. Write why you want it.`, `Ulitumika ${l}, tofauti ya wiki 4. Mwalimu na Mkurugenzi wa Muziki lazima wakubali wote. Andika kwa nini unautaka.`);
  case "reason": return T(`Used on ${l}. It has rested, so you may bring it. Write why you want it.`, `Ulitumika ${l}. Umepumzika, unaweza kuuleta. Andika kwa nini unautaka.`);
  case "let": return T(`${c.who || "The Music Director"} let this song in for that day: ${c.why}`, `${c.who || "Mkurugenzi wa Muziki"} ameruhusu wimbo huu siku hiyo: ${c.why}`);
  default: return ""; } }
/* a line under a form that says how it stands. Gives the answer back */
export function hint(el, title, date) { const c = title ? check(title, date) : null; el.hidden = !c; el.className = "sr-hint " + (!c ? "" : stops(c) ? "stop" : c.what === "ask" ? "ask" : c.what === "new" || c.what === "let" ? "good" : "note"); el.textContent = c ? words(c) : ""; return c; }
/* the coming Sundays and planned services, for a list to choose from */
export function days(planned = [], n = 10) { const L = new Map(), d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); for (let i = 0; i < n; i++) { L.set(iso(d), T("Sunday service", "Ibada ya Jumapili")); d.setDate(d.getDate() + 7); } planned.forEach(p => L.set(p.date, p.name)); return [...L].sort((a, b) => a[0].localeCompare(b[0])).map(([date, name]) => ({ date, name })); }

/* ---------- writing ---------- */
/* the app stopped a song: the Music Director and the teachers hear it */
export async function alarm(me, title, date, c, reason) {
  const ref = doc(db, "repeatAlerts", me.uid + "_" + date + "_" + keyOf(title));
  await save(setDoc(ref, { title: title.slice(0, 120), date, kind: c.what === "place" ? "place" : "rest", lastOn: c.last || "", reason: String(reason || "").slice(0, 500), memberUid: me.uid, memberName: me.name.slice(0, 80), status: "blocked", at: serverTimestamp() })).catch(e => { if (e?.code !== "permission-denied") throw e; });
}
/* sends a proposal, or stops it and tells the leaders. Gives {sent}, {stopped} or {ask} with words for the person */
export async function bring(me, o) {
  if (o.part === "Hymns" && !o.songId) { const c = correct(o.title); if (c.sure) o = { ...o, title: c.title }; }
  const c = check(o.title, o.serviceDate), reason = String(o.reason || "").trim();
  if (c.what === "date") return { ask: "date", say: words(c) };
  if (stops(c)) { if (!c.same) await alarm(me, o.title, o.serviceDate, c, reason); return { stopped: true, c, say: words(c) + (c.same ? "" : " " + T("The Music Director and the teachers were told.", "Mkurugenzi wa Muziki na walimu wamejulishwa.")) }; }
  if (needsReason(c) && reason.length < 5) return { ask: "reason", say: T("This song was used before. Write why you want it, then send.", "Wimbo huu ulishatumika. Andika kwa nini unautaka, kisha tuma.") };
  const s = (v, n) => String(v || "").slice(0, n), d = { memberUid: me.uid, memberName: me.name.slice(0, 80), songId: s(o.songId, 128), title: s(o.title.trim(), 120), artist: s(o.artist, 120), language: s(o.language, 30), key: s(o.key, 12), link: s(o.link, 320), lyrics: s(o.lyrics, 12000), reason: s(reason, 500), serviceDate: o.serviceDate || "", status: "pending", createdAt: serverTimestamp(), ...(o.dayId ? { dayId: o.dayId } : {}), ...(o.part ? { part: s(o.part, 40) } : {}) };
  const job = addDoc(collection(db, "songProposals"), d), sent = await Promise.race([job.then(() => true), new Promise(f => setTimeout(f, navigator.onLine ? 6000 : 60, false))]); if (!sent) job.catch(() => {});
  if (o.part === "Hymns") import("./jwt-book-songs.js").then(b => b.record(me, [d])).catch(() => {});
  return { sent: true, waits: !sent, say: sent ? T(d.title + " was sent. You see the answer under My songs.", d.title + " umetumwa. Utaona jibu kwenye Nyimbo zangu.") : T(d.title + " is saved here and goes by itself when there is internet.", d.title + " umehifadhiwa hapa na utajituma wenyewe mtandao ukirudi.") };
}
/* the record of use. b is a batch */
export function mark(b, title, date, me, away) {
  if (!date) return; const k = keyOf(title), u = use[k] || {}, L = [...new Set([...(u.days || []), ...(away ? [] : [date])])].filter(d => !away || d !== date).sort().slice(-40);
  b.set(doc(db, "songUse", k), { title: String(title).slice(0, 160), lastOn: L.at(-1) || "", prevOn: L.at(-2) || "", days: L, by: me.uid, at: serverTimestamp() }, { merge: true });
  if (away) free(b, title, date, me);
}
/* gives the one place back */
export function free(b, title, date, me) {
  const k = keyOf(title); if (slots[date]?.keys.includes(k)) { const i = slots[date].keys.indexOf(k); b.set(doc(db, "repeatSlots", date), { keys: slots[date].keys.filter((_, n) => n !== i), titles: slots[date].titles.filter((_, n) => n !== i), by: me.uid, at: serverTimestamp() }); }
}
/* a repeated song takes the one place of that service */
export function place(b, title, date, me) { const c = check(title, date), k = keyOf(title); if (!["ask", "reason"].includes(c.what)) return; const s = slots[date] || { keys: [], titles: [] }; if (!s.keys.includes(k)) b.set(doc(db, "repeatSlots", date), { keys: [...s.keys, k], titles: [...s.titles, String(title).slice(0, 120)], by: me.uid, at: serverTimestamp() }); }
/* the Music Director or the Super Admin lets a song in for one day */
export const letIn = (b, title, date, why, me) => b.set(doc(db, "songUse", keyOf(title)), { pass: { on: date, why: why.slice(0, 300), by: me.uid, byName: me.name.slice(0, 80) }, by: me.uid, at: serverTimestamp() }, { merge: true });
export async function answer(a, yes, why, me) {
  const b = writeBatch(db); if (yes) letIn(b, a.title, a.date, why, me);
  b.update(doc(db, "repeatAlerts", a.id), { status: yes ? "allowed" : "refused", answer: String(why || "").slice(0, 300), answeredBy: me.uid, answeredByName: me.name.slice(0, 80), answeredAt: serverTimestamp() }); await save(b.commit());
  if (a.memberUid !== me.uid) note(db, a.memberUid, me, { kind: "song", title: (yes ? "You may bring " : "Let it rest: ") + a.title.slice(0, 50), text: (yes ? "For " + nice(a.date) + ". Now suggest it again from the Song Book." : "Please choose another song for " + nice(a.date) + ".") + (why ? "\n" + why : ""), href: "song-book.html" }).catch(() => {});
  if (yes) teachers(me, a.title, a.date, why);
}
/* the teachers see when a leader lets a song in, and why */
export async function teachers(me, title, date, why) {
  const [A, B] = await Promise.all(["songProposals", "team"].map(n => getDoc(doc(db, "settings", n)).then(s => s.data() || {}, () => ({})))), L = new Set([...(A.teacherUids || []), ...(B.teachers || [])]); L.delete(me.uid);
  L.forEach(u => note(db, u, me, { kind: "song", title: "Let in without rest: " + String(title).slice(0, 40), text: me.name + " let this song in for " + nice(date) + ".\n" + why, href: "teacher-workspace.html#songs" }).catch(() => {}));
}
export const setRepeats = (n, me) => save(setDoc(doc(db, "settings", "songRules"), { repeats: n, by: me.uid, at: serverTimestamp() }));
/* services that were planned before this record began, once a day on a leader's device */
export function catchUp(me, planned) { const at = "jwt_use_at", now = iso(new Date()); try { if (localStorage[at] === now) return; } catch {} if (!ready) return; const add = {}; planned.forEach(p => p.date && p.titles.forEach(t => { const u = use[keyOf(t)]; if (t && !(u?.days || []).includes(p.date)) (add[keyOf(t)] ||= { t, d: new Set() }).d.add(p.date); }));
  const E = Object.values(add).slice(0, 200); try { localStorage[at] = now; } catch {} if (!E.length) return; const b = writeBatch(db); E.forEach(({ t, d }) => { const u = use[keyOf(t)] || {}, L = [...new Set([...(u.days || []), ...d])].sort().slice(-40); b.set(doc(db, "songUse", keyOf(t)), { title: String(t).slice(0, 160), lastOn: L.at(-1), prevOn: L.at(-2) || "", days: L, by: me.uid, at: serverTimestamp() }, { merge: true }); }); return save(b.commit()).catch(() => {}); }
/* the leader plans a service alone: gives the songs that rest and the repeated ones */
export const look = (titles, date) => { const L = titles.map(t => ({ t, c: check(t, date, true) })).filter(x => !["new", "same", "let"].includes(x.c.what)), old = L.filter(x => !stops(x.c)); return { rest: L.filter(x => x.c.what === "blocked"), many: old.length > repeats || L.some(x => x.c.what === "place") ? [...old, ...L.filter(x => x.c.what === "place")] : [], old }; };
export const waitReady = () => new Promise(f => { if (ready) return f(true); const g = () => { if (ready) { hear.delete(g); f(true); } }; watch(g); setTimeout(() => f(ready), 4000); });
