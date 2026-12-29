/* Nyimbo za vitabuni: every hymn that is proposed for a service is recorded here by itself, once, for the whole team.
   Only the name, the singer, the language, the key, and the book and number. Never the words, they belong to the books. */
import { db } from "../../firebase-config.js";
import { collection, doc, getDocs, onSnapshot, query, where, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { keyOf } from "./jwt-song-key.js";
import { TENZI, BOOK, correct, same, numberOf } from "./jwt-hymn-names.js";
let L = [], known = null, on = false, off = false; const hear = new Set(), tried = new Set(), wait = [], cut = (v, n) => String(v || "").trim().slice(0, n);
const num = s => { const n = parseInt(s.no, 10); return Number.isFinite(n) ? n : 1e6; }, from = b => { if (b.book) return b; const n = numberOf(b.title); return n ? { ...b, book: BOOK, no: String(n) } : b; };
export const shut = () => off;
export const list = () => L, names = () => L.map(b => b.title);
/* the hymn of the group that has this name, also when it was written in another way */
export const find = t => { const k = keyOf(t); return L.find(b => b.id === k || (b.also || []).includes(k)) || L.find(b => same(b.title, t) || (b.also || []).some(a => same(a.slice(2), t))); };
export const isHymn = t => !!find(t) || !!numberOf(t);
/* f runs at every change */
export function watch(f) {
  if (f) { hear.add(f); if (known) f(); } if (on) return; on = true;
  onSnapshot(collection(db, "bookSongs"), s => { known = true; L = s.docs.map(d => from({ id: d.id, ...d.data() })).sort((a, b) => String(a.book || "\uffff").localeCompare(String(b.book || "\uffff")) || num(a) - num(b) || String(a.title).localeCompare(String(b.title))); hear.forEach(g => { try { g(); } catch {} }); send(); }, () => { on = false; off = true; hear.forEach(g => { try { g(); } catch {} }); });
}
/* the name is corrected first. A hymn that the group has already is not written again */
function send() { if (!known || off) return; for (const { me, s } of wait.splice(0)) { const c = correct(s.title, names()), title = c.sure || !c.near ? c.title : cut(s.title, 120), id = keyOf(title); if (id === "s_" || find(title) || find(s.title) || [...tried].some(t => keyOf(t) === id || same(t, title))) continue; tried.add(title);
  setDoc(doc(db, "bookSongs", id), { title: cut(title, 120), artist: cut(s.artist, 120), language: cut(s.language, 30), key: cut(s.key, 12), book: "", no: "", also: [], by: me.uid, at: serverTimestamp() }).catch(() => {}); } }
/* P: proposals or songs. Only the part Hymns is recorded, and nothing that was taken back */
export function record(me, P) { const H = P.filter(p => p?.title && p.part === "Hymns" && p.status !== "withdrawn"); if (!me || !H.length || off) return; H.slice(0, 300).forEach(s => wait.push({ me, s })); watch(); send(); }
/* a leader or a teacher corrects a hymn. With another name it moves, and the old name is remembered, so it never comes back twice */
export function change(b, me, { title, book, no }) {
  const id = keyOf(title), v = { book: cut(book, 60), no: cut(no, 8), at: serverTimestamp() }; if (id === b.id) return title === b.title ? updateDoc(doc(db, "bookSongs", id), v) : updateDoc(doc(db, "bookSongs", id), { ...v, title: cut(title, 120) });
  const there = L.find(x => x.id === id), also = [...new Set([...(there?.also || []), ...(b.also || []), b.id])].filter(k => k !== id).slice(-20), w = writeBatch(db);
  if (there) w.update(doc(db, "bookSongs", id), { ...v, also }); else w.set(doc(db, "bookSongs", id), { title: cut(title, 120), artist: b.artist || "", language: b.language || "", key: b.key || "", also, by: me.uid, ...v });
  w.delete(doc(db, "bookSongs", b.id)); return w.commit(); }
export const remove = id => deleteDoc(doc(db, "bookSongs", id));
/* which hymns were in which service. used: the record of all songs with their days. Gives [{date, titles}], the newest first */
export async function services(used, since) {
  const D = new Map(), put = (d, t) => { const n = find(t)?.title || TENZI[numberOf(t) - 1] || t, S = D.get(d) || D.set(d, new Map()).get(d); if (![...S.values()].some(x => same(x, n))) S.set(keyOf(n), n); };
  used.forEach(u => { if (isHymn(u.title)) (u.days || [u.lastOn]).filter(d => d >= since).forEach(d => put(d, u.title)); });
  const all = new Map(); try { (await getDocs(query(collection(db, "worshipDays"), where("date", ">=", since)))).docs.forEach(x => { const v = x.data(); all.set(v.date, v); (v.songs || []).forEach(s => { if (s.part === "Hymns" || isHymn(s.title)) put(v.date, s.title); else if (!D.has(v.date)) D.set(v.date, new Map()); }); }); } catch {}
  return [...D].map(([date, S]) => ({ date, titles: [...S.values()], day: all.get(date) })).sort((a, b) => b.date.localeCompare(a.date));
}
