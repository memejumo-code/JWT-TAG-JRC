/* The days people are away. Each person writes the own days into awayDays, and whoever plans people reads them. */
import { collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const tidy = L => (Array.isArray(L) ? L : []).filter(x => x && DATE.test(x.from) && DATE.test(x.to) && x.from <= x.to).map(x => ({ from: x.from, to: x.to, why: String(x.why || "").slice(0, 120) })).sort((a, b) => a.from.localeCompare(b.from));
/* f runs after every change. bad runs when this person may not read it */
export function watchAway(db, f = () => {}, bad = () => {}) {
  let A = []; onSnapshot(collection(db, "awayDays"), s => { A = s.docs.map(d => ({ uid: d.id, name: String(d.data().name || "A member"), days: tidy(d.data().days) })); f(); }, bad);
  const on = (u, day) => A.find(p => p.uid === u)?.days.find(x => x.from <= day && day <= x.to) || null;
  return { on, all: () => A, list: day => A.map(p => ({ uid: p.uid, name: p.name, ...on(p.uid, day) })).filter(x => x.from).sort((a, b) => a.name.localeCompare(b.name)) };
}
