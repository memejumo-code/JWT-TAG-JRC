/* Worship days: who leads which part, on which day. Shared by the Teacher's page and by My service. */
import "./jwt-ready.js";
import { collection, doc, onSnapshot, query, where, orderBy, addDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
export const KINDS = { swahili: "Swahili service", international: "International service", crusade: "Open air crusade", convention: "Convention", marriage: "Marriage", appreciation: "Appreciation", special: "Special service", youth: "Youth service", prayer: "Prayer meeting", other: "Another name" };
export const PARTS = ["Praise", "Worship", "Offering", "Special song", "Opening", "Hymns", "Closing", "Altar call", "The whole service"];
export const STEPS = ["", "Beginner", "Growing", "Ready to assist", "Worship leader"];
export const LEAD = ["admin", "music_director", "super_admin"];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const ico = n => `<svg class="ico" aria-hidden="true"><use href="assets/icons/jwt-icons.svg#${n}"/></svg>`;
export const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), today = () => iso(new Date()), plus = (s, n) => { const d = new Date(s + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
export const day = (s, o = { weekday: "long", day: "numeric", month: "long" }) => new Date(s + "T12:00").toLocaleDateString("en-GB", o), short = s => day(s, { weekday: "short", day: "numeric", month: "short" });
export const title = d => d.title || KINDS[d.kind] || "Service", ms = t => t?.toMillis?.() || Date.now();
export const partsOf = (d, uid) => (d.slots || []).filter(s => s.uids.includes(uid)).map(s => s.part);
/* without internet a change waits on the device and is sent later, so nothing hangs */
export const save = async job => { if (navigator.onLine) await job; else job.catch(() => {}); };
export const why = e => e?.code === "permission-denied" ? "The database did not allow this. Ask the Super Admin." : navigator.onLine ? "Not saved: " + (e?.message || "try again") : "There is no internet.";
export const listen = (db, from, f, bad) => onSnapshot(query(collection(db, "worshipDays"), where("date", ">=", from), orderBy("date")), s => { const L = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99"))); try { localStorage.setItem("jwt_sun", JSON.stringify({ days: L.filter(d => d.date >= today()).slice(0, 3).map(({ at, plan, now, ...x }) => x) })); } catch {} f(L); }, bad || (() => {}));
export const songKey = s => String(s.songId || s.from || s.title).replace(/[^\w-]/g, "_").slice(0, 80);
/* how many days a person has practised one song of a service. It stands beside I know it, as "3:2026-12-29", and the person sends it on purpose */
export const didKey = k => "n_" + k.slice(0, 76), did = (songs, k) => { const m = /^(\d+):(\d{4}-\d{2}-\d{2})$/.exec(songs?.[didKey(k)] || ""); return m ? { n: +m[1], on: m[2] } : { n: 0, on: "" }; }, didNow = (songs, k) => { const o = did(songs, k); return o.on === today() ? o.n > 1 ? o.n - 1 + ":" + plus(today(), -1) : "" : o.n + 1 + ":" + today(); };
export function say(t, bad) { let e = document.getElementById("tSay"); if (!e) { e = document.createElement("p"); e.id = "tSay"; e.setAttribute("role", "status"); document.body.append(e); } (document.querySelector("dialog[open]") || document.body).append(e); e.textContent = t; e.classList.toggle("bad", !!bad); e.hidden = !t; clearTimeout(say.t); say.t = setTimeout(() => { e.hidden = true; }, bad ? 9000 : 5000); }
/* a window over the page. f gets it and returns true when it may close */
/* a window brings its look with it, also on pages that do not have it, such as Home */
const dress = () => { if (document.querySelector('link[href*="jwt-teach.css"]')) return; const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("../css/jwt-teach.css", import.meta.url).href; document.head.append(l); }; dress();
export function sheet(head, body, foot = "") { document.querySelector("dialog.t-sheet")?.remove(); const d = document.createElement("dialog"); d.className = "t-sheet"; d.innerHTML = `<form method="dialog"><header><h2>${esc(head)}</h2><button type="button" class="t-x" aria-label="Close">${ico("close")}</button></header><div class="t-body">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</form>`; d.querySelector(".t-x").onclick = () => d.close(); d.addEventListener("close", () => { const s = document.getElementById("tSay"); if (s && d.contains(s)) document.body.append(s); setTimeout(() => d.remove(), 50); }); document.body.append(d); d.showModal(); return d; }

/* ---------- the month ---------- */
export function month(el, o) {
  let m = (o.start || today()).slice(0, 7), picked = o.start || today(), days = [];
  const draw = () => {
    const [y, n] = m.split("-").map(Number), first = new Date(y, n - 1, 1, 12), lead = (first.getDay() + 6) % 7, last = new Date(y, n, 0).getDate(), by = {}; days.forEach(d => (by[d.date] ||= []).push(d));
    let h = `<div class="t-mh"><button type="button" data-m="-1" aria-label="Month before">${ico("back")}</button><h2>${first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2><button type="button" data-m="1" aria-label="Next month">${ico("arrow")}</button></div><div class="t-grid" role="group" aria-label="Days of the month">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(x => `<span class="t-wd">${x}</span>`).join("")}${"<i></i>".repeat(lead)}`;
    for (let i = 1; i <= last; i++) { const s = m + "-" + String(i).padStart(2, "0"), L = by[s] || [], mine = L.some(d => d.leaderUids?.includes(o.me)); h += `<button type="button" class="t-d${s === today() ? " now" : ""}${L.length ? " has" : ""}${mine ? " mine" : ""}" data-day="${s}" aria-pressed="${s === picked}" aria-label="${day(s)}${L.length ? ", " + L.map(title).join(", ") : ""}"><b>${i}</b>${L.slice(0, 2).map(d => `<span class="k-${esc(d.kind)}">${esc(title(d))}</span>`).join("")}${L.length > 2 ? `<span>${L.length - 2} more</span>` : ""}</button>`; }
    el.innerHTML = h + "</div>"; };
  el.onclick = e => { const a = e.target.closest("[data-m]"), b = e.target.closest("[data-day]"); if (a) { const [y, n] = m.split("-").map(Number); m = iso(new Date(y, n - 1 + Number(a.dataset.m), 1, 12)).slice(0, 7); draw(); o.moved?.(m); } if (b) { picked = b.dataset.day; draw(); el.querySelector(`[data-day="${picked}"]`)?.focus({ preventScroll: true }); o.pick(picked); } };
  draw(); return { set: L => { days = L; draw(); }, day: () => picked, month: () => m, go: s => { picked = s; m = s.slice(0, 7); draw(); } };
}
const ANS = { yes: ["Yes, can", "yes"], no: ["Cannot", "no"] };
/* one service, with its leaders and songs */
export function card(d, me, foot = "") {
  return `<article class="t-card" data-id="${esc(d.id)}"><header><span class="t-date"><b>${day(d.date, { day: "numeric" })}</b>${day(d.date, { month: "short" })}</span><div><h3>${esc(title(d))}</h3><p>${day(d.date, { weekday: "long" })}${d.time ? ", " + esc(d.time) : ""}${d.place ? ", " + esc(d.place) : ""}</p></div></header>${(d.slots || []).map(s => `<div class="t-slot"><b>${esc(s.part)}</b><ul>${s.uids.map((u, i) => { const a = d.answers?.[u], [t, c] = ANS[a?.a] || ["Not answered", "wait"]; return `<li class="${c}${u === me ? " me" : ""}">${esc(u === me ? "You" : s.names[i])}<small>${t}</small></li>`; }).join("") || '<li class="wait">Nobody yet</li>'}</ul></div>`).join("")}${d.note ? `<p class="t-note">${esc(d.note)}</p>` : ""}${d.songs?.length ? `<div class="t-songs"><b>Songs</b><ol>${d.songs.map(s => `<li>${esc(s.title)}${s.key ? `, key ${esc(s.key)}` : ""}<small>${esc(s.part || "")}</small></li>`).join("")}</ol></div>` : ""}${foot ? `<footer>${foot}</footer>` : ""}</article>`;
}
export const none = t => `<p class="t-none">${t}</p>`;
/* one message for one person. Leaders and appointed teachers may write these */
export const note = (db, uid, me, o) => save(addDoc(collection(db, "notifications", uid, "items"), { title: o.title.slice(0, 80), message: o.text.slice(0, 900), kind: o.kind || "service", href: o.href || "my-service.html", by: me.uid, read: false, createdAt: serverTimestamp() }).then(r => { import("./jwt-push.js").then(p => p.ring("one", { id: r.id, to: uid, title: o.title, text: o.text, href: o.href || "my-service.html" })).catch(() => {}); return r; }));
export const merge = (db, path, v) => save(setDoc(doc(db, ...path), v, { merge: true }));
/* the leaders of the team, and the work of the media team */
export const OFFICES = { cp1: "Chairperson (CP 1)", cp2: "Assistant (CP 2)", cp3: "Assistant (CP 3)", sec: "Secretary", tre: "Treasurer", media: "Media leader", costume: "Costumes helper" };
export const MEDIA = { projector_operator: "Projector", sound_engineer: "Sound", media: "Camera and live" };
export const money = n => Number(n || 0).toLocaleString("en-GB") + " TZS";
export const picker = (team, uids) => `<ul class="t-pickers">${team.map(p => `<li><label><input type="checkbox" name="u" value="${esc(p.uid)}"${uids.includes(p.uid) ? " checked" : ""}><span>${esc(p.name)}</span></label></li>`).join("")}</ul>`, picked = s => [...s.querySelectorAll("[name=u]:checked")].map(i => i.value).slice(0, 100);
/* the overseers see attendance in numbers only, without names */
export const total = (db, d, marks) => { const n = k => Object.values(marks).filter(x => x === k).length; return save(setDoc(doc(db, "attendanceTotals", d), { date: d, p: n("p"), l: n("l"), a: n("a") })).catch(() => {}); };
