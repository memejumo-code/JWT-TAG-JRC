/* Messages that arrive like an SMS: a card at the top, a sound and a short vibration, on every page and for every member.
   notices/{id} are for the whole team. notifications/{person}/items are for one person. */
import { collection, doc, setDoc, addDoc, getDoc, updateDoc, onSnapshot, query, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { playBell } from "./jwt-bell.js";
export const root = new URL("../../", import.meta.url).href;
const here = location.href.split(/[?#]/)[0].slice(root.length) || "index.html";
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const ico = n => `<svg class="ico" aria-hidden="true"><use href="${root}assets/icons/jwt-icons.svg#${n}"/></svg>`;
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const KIND = { song: ["music", "Music"], service: ["plan", "Service"], rehearsal: ["rehearse", "Rehearsal"], notice: ["bell", "Notice"], update: ["download", "Update"], me: ["mypage", "For you"], chat: ["chat", "Super Admin"] };
/* only pages of JWT itself may be opened from a message */
export const link = h => /^(music-director\/)?[a-z0-9-]+\.html(#[\w=-]*)?$/i.test(h || "") ? root + h : "";

/* ---------- the card that arrives ---------- */
const css = document.createElement("link"); css.rel = "stylesheet"; css.href = root + "assets/css/jwt-notice.css"; document.head.append(css);
let line = [], on = null, timer = 0;
/* never over words that are being shown, or a full screen view */
const quiet = () => document.documentElement.classList.contains("only-on") || document.fullscreenElement && here.includes("projector") || document.getElementById("present")?.classList.contains("hidden") === false;
export function sms(m) { line.push(m); if (line.length > 3) line = [{ kind: "notice", title: line.length + " new messages", text: line.map(x => x.title).join(", "), go: () => { location.href = root + "messages.html"; } }]; next(); }
function next() {
  if (on || !line.length) return; if (document.hidden || quiet()) { clearTimeout(timer); timer = setTimeout(next, 4000); return; }
  const m = line.shift(), [i, name] = KIND[m.kind] || KIND.notice; on = document.createElement("section"); on.className = "sms k-" + (m.kind || "notice"); on.dataset.nohelp = ""; on.setAttribute("role", "status");
  on.innerHTML = `<button type="button" class="sms-main"><span class="sms-face">${ico(i)}</span><span class="sms-say"><small>JWT Hub, ${esc(name)}</small><b>${esc(m.title)}</b><span>${esc(m.text)}</span></span></button><div class="sms-do">${m.go ? `<button type="button" data-go>${esc(m.act || "Open")}</button>` : ""}<button type="button" data-no>${m.go ? "Later" : "OK"}</button></div>`;
  const off = () => { if (!on) return; const e = on; on = null; clearTimeout(timer); e.classList.add("out"); setTimeout(() => e.remove(), 260); setTimeout(next, 500); }, go = () => { m.read?.(); off(); m.go?.(); };
  on.querySelector(".sms-main").onclick = go; on.querySelector("[data-go]")?.addEventListener("click", go); on.querySelector("[data-no]").onclick = off;
  let y = null; on.addEventListener("touchstart", e => { y = e.touches[0].clientY; }, { passive: true }); on.addEventListener("touchmove", e => { if (y !== null && y - e.touches[0].clientY > 26) { y = null; off(); } }, { passive: true });
  document.body.append(on); if (!m.still) { try { playBell(); } catch {} try { if (localStorage.getItem("jwt_bell_sound") !== "off" && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([60, 70, 60]); } catch {} }
  timer = setTimeout(off, m.stay || 11000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) next(); });
/* JWT is open but behind another window: the computer or phone itself shows it, when the person allowed that */
async function outside(m) {
  if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return false;
  try { const r = await navigator.serviceWorker?.getRegistration(), o = { body: m.text, icon: root + "assets/icons/app/icon-192.png", badge: root + "assets/icons/app/monochrome-512.png", tag: m.id, data: { url: m.url || root + "messages.html" } }; if (r) await r.showNotification(m.title, o); else new Notification(m.title, o); return true; } catch { return false; }
}

/* ---------- listening ---------- */
const framed = (() => { try { return parent !== self; } catch { return true; } })();
let me = null, db = null, team = [], mine = [];
const ms = t => t?.toMillis?.() || Date.now(), watchers = new Set();
export const watch = f => { watchers.add(f); f(team, mine); return () => watchers.delete(f); };
export const seenAt = () => Number(get("jwt_msg_seen") || 0);
export const allSeen = () => { put("jwt_msg_seen", Date.now()); count(); mine.filter(x => x.read !== true).forEach(x => readOne(x.id)); };
const readOne = id => updateDoc(doc(db, "notifications", me.uid, "items", id), { read: true, readAt: serverTimestamp() }).catch(() => {});
export const unread = () => team.filter(x => x.by !== me?.uid && ms(x.at) > seenAt());
function count() {
  const t = unread(), n = t.length + mine.filter(x => x.read !== true).length; window.JWTTeamNews = { count: t.length, titles: t.map(x => x.title) }; dispatchEvent(new Event("jwt:msgs"));
  document.querySelectorAll("[data-msg-dot]").forEach(e => { e.hidden = !n; e.textContent = n > 99 ? "99" : n || ""; }); try { (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch?.(() => {}); } catch {} watchers.forEach(f => f(team, mine));
}
/* each message arrives once on a device, also when it came while JWT was closed */
function arrive(list, now) {
  const told = new Set(get("jwt_msg_told") || []), first = get("jwt_msg_since"); if (!first) put("jwt_msg_since", Date.now());
  const L = list.filter(x => !told.has(x.id)); L.forEach(x => told.add(x.id)); put("jwt_msg_told", [...told].slice(-200)); if (!first || here === "messages.html") return;
  L.filter(x => x.when > first - 6e4 && Date.now() - x.when < 5 * 864e5).sort((a, b) => a.when - b.when).forEach(async x => { if (!await outside(x)) sms(x); });
}
export async function start(database, who) {
  if (me) return; me = who; db = database; if (framed || here === "music-director/projector.html") return; if (!get("jwt_msg_seen")) put("jwt_msg_seen", Date.now() - 2 * 864e5);
  onSnapshot(query(collection(db, "notices"), orderBy("at", "desc"), limit(40)), s => { if (s.metadata.hasPendingWrites) return; team = s.docs.map(d => ({ id: d.id, ...d.data() })); arrive(team.filter(x => x.by !== me.uid).map(x => ({ id: "t" + x.id, kind: x.kind, title: x.title, text: x.text, when: ms(x.at), url: link(x.href), go: link(x.href) ? () => { location.href = link(x.href); } : () => { location.href = root + "messages.html"; } }))); count(); }, () => {});
  onSnapshot(query(collection(db, "notifications", me.uid, "items"), orderBy("createdAt", "desc"), limit(30)), async s => {
    mine = s.docs.map(d => ({ id: d.id, ...d.data() })); const ok = await current();
    /* a reminder to update is finished as soon as this device has that version */
    mine.filter(x => x.kind === "update" && x.read !== true && ok && x.news && ok >= x.news).forEach(x => { x.read = true; readOne(x.id); });
    arrive(mine.filter(x => x.read !== true).map(x => ({ id: "m" + x.id, kind: x.kind === "update" ? "update" : KIND[x.kind] ? x.kind : "me", title: x.title || "JWT news", text: x.message || "", when: ms(x.createdAt), stay: x.kind === "update" ? 25000 : 0, still: !!document.getElementById("jwtBell"), act: x.kind === "update" ? "Update now" : "Open", url: link(x.href), read: () => readOne(x.id), go: () => x.kind === "update" ? window.JWTCheckUpdate?.() : location.href = link(x.href) || root + "messages.html" }))); count();
  }, () => {});
  report(); navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.jwtGo?.startsWith(root)) location.href = e.data.jwtGo; }); setTimeout(() => import("./jwt-welcome.js").then(m => m.offer(db, me)).catch(() => {}), 600);
}

/* ---------- telling the team ---------- */
export const day = () => new Date().toISOString().slice(0, 10);
const whoAmI = () => me || import("./jwt-help.js").then(m => m.ready).catch(() => null);
export async function tell(o) {
  await whoAmI(); if (!me || !["admin", "music_director", "super_admin"].includes(me.role)) return false;
  const d = { kind: KIND[o.kind] ? o.kind : "notice", title: String(o.title).slice(0, 80), text: String(o.text || "").slice(0, 400), href: String(o.href || "").slice(0, 120), by: me.uid, byName: me.name.slice(0, 80), at: serverTimestamp() };
  const job = o.id ? setDoc(doc(db, "notices", String(o.id).replace(/[^\w-]/g, "_").slice(0, 100)), d) : addDoc(collection(db, "notices"), d); if (navigator.onLine) await job; else job.catch(() => {}); return true;
}
const names = L => L.slice(0, 6).map(s => s.title + (s.key ? ", key " + s.key : "")).join("\n") + (L.length > 6 ? "\nand " + (L.length - 6) + " more" : "");
export async function tellSongs(added, changed) {
  const href = "member-dashboard.html#songs";
  if (added.length === 1) await tell({ kind: "song", id: "song-" + added[0].id, title: "New song: " + added[0].title, text: [added[0].artist, added[0].key ? "Key " + added[0].key : "", "Open it and start to learn it."].filter(Boolean).join(". "), href });
  else if (added.length) await tell({ kind: "song", title: added.length + " new songs", text: names(added), href });
  if (changed.length === 1) { const c = changed[0], k = c.what.includes("key") && c.key; await tell({ kind: "song", id: "change-" + c.id + "-" + day(), title: "Song changed: " + c.title, text: (k ? "The new key is " + c.key + ". " : "") + (c.what.filter(w => w !== "key" || !k).length ? "New " + c.what.filter(w => w !== "key" || !k).join(", ") + ". " : "") + "Look at it before you practise.", href }); }
  else if (changed.length) await tell({ kind: "song", title: changed.length + " songs changed", text: names(changed), href });
}
export const toOne = async (uid, o) => await whoAmI() && addDoc(collection(db, "notifications", uid, "items"), { title: o.title.slice(0, 80), message: o.text.slice(0, 900), kind: o.kind || "me", ...(o.href ? { href: o.href } : {}), ...(o.news ? { news: o.news } : {}), read: false, createdAt: serverTimestamp() });

/* ---------- which version this device has ---------- */
let have = null; const current = async () => { if (have !== null) return have; try { have = (await (await fetch(root + "assets/whats-new.json")).json()).news[0].id; } catch { have = ""; } return have; };
async function report() {
  const news = await current(); if (!news || !navigator.onLine) return; const A = window.JWTAndroid, kind = A ? "app" : matchMedia("(display-mode:standalone)").matches ? "installed" : /Mobi|Android/i.test(navigator.userAgent) ? "phone" : "computer", was = get("jwt_told_version") || {};
  if (was.uid === me.uid && was.news === news && Date.now() - was.at < 864e5) return;
  setDoc(doc(db, "appUse", me.uid), { name: me.name.slice(0, 80), at: serverTimestamp(), devices: { [kind]: { news, app: String(A?.version?.() || "").slice(0, 20), at: Date.now() } } }, { merge: true }).then(() => put("jwt_told_version", { uid: me.uid, news, at: Date.now() })).catch(() => {});
}
export const setWelcome = v => setDoc(doc(db, "appUse", me.uid), { name: me.name.slice(0, 80), welcome: v, at: serverTimestamp() }, { merge: true });
export const getUse = async () => (await getDoc(doc(db, "appUse", me.uid))).data() || {};
