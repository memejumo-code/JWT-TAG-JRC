/* Messages that arrive like an SMS: a card at the top, a sound and a short vibration, on every page and for every member.
   notices/{id} are for the whole team. notifications/{person}/items are for one person. */
import { collection, doc, setDoc, addDoc, getDoc, updateDoc, onSnapshot, query, orderBy, limit, serverTimestamp, where, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { playBell } from "./jwt-bell.js";
export const root = new URL("../../", import.meta.url).href;
const here = location.href.split(/[?#]/)[0].slice(root.length) || "index.html";
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const ico = n => `<svg class="ico" aria-hidden="true"><use href="${root}assets/icons/jwt-icons.svg#${n}"/></svg>`;
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const KIND = { song: ["music", "Music"], service: ["plan", "Service"], rehearsal: ["rehearse", "Rehearsal"], notice: ["bell", "Notice"], update: ["download", "Update"], me: ["mypage", "For you"], wear: ["heart", "What to wear"], alarm: ["clock", "Alarm"], word: ["heart", "A word for you"], chat: ["chat", "Super Admin"] };
/* only pages of JWT itself may be opened from a message */
export const link = h => /^(music-director\/)?[a-z0-9-]+\.html(#[\w=-]*)?$/i.test(h || "") ? root + h : "";

/* in the app and in full screen the pages lie over the page that stays, so another page is opened over it too */
export const jump = u => { const s = window.JWTShell; s?.full?.() || document.documentElement.classList.contains("jwt-shelled") ? s.go(u) : location.href = u; };
const inside = (() => { try { return parent !== self; } catch { return true; } })();

/* ---------- the card that arrives ---------- */
const css = document.createElement("link"); css.rel = "stylesheet"; css.href = root + "assets/css/jwt-notice.css"; document.head.append(css);
let line = [], on = null, timer = 0;
/* never over words that are being shown, or a full screen view */
const front = () => { const f = [...document.querySelectorAll(".jwt-layer")].find(e => e.style.display !== "none" && e.style.visibility === "visible"); try { return f?.contentDocument?.documentElement || document.documentElement; } catch { return document.documentElement; } };
export const quiet = () => front().classList.contains("only-on") || document.fullscreenElement && here.includes("projector") || document.getElementById("present")?.classList.contains("hidden") === false;
export function sms(m) { line.push(m); if (line.length > 3) line = [{ kind: "notice", title: line.length + " new messages", text: line.map(x => x.title).join(", "), go: () => { jump(root + "messages.html"); } }]; next(); }
function next() {
  if (on || !line.length) return; if (document.hidden || inside && window.JWTResting || quiet()) { clearTimeout(timer); timer = setTimeout(next, 4000); return; }
  const m = line.shift(), [i, name] = KIND[m.kind] || KIND.notice; on = document.createElement("section"); on.className = "sms k-" + (m.kind || "notice"); on.dataset.nohelp = ""; on.setAttribute("role", "status");
  on.innerHTML = `<button type="button" class="sms-main"><span class="sms-face">${ico(i)}</span><span class="sms-say"><small>JWT Hub, ${esc(name)}</small><b>${esc(m.title)}</b><span>${esc(m.text)}</span></span></button><div class="sms-do">${m.go ? `<button type="button" data-go>${esc(m.act || "Open")}</button>` : ""}<button type="button" data-no>${m.no || (m.go ? "Later" : "OK")}</button></div>`;
  const off = () => { if (!on) return; const e = on; on = null; clearTimeout(timer); e.classList.add("out"); setTimeout(() => e.remove(), 260); setTimeout(next, 500); }, go = () => { m.read?.(); off(); m.go?.(); };
  on.querySelector(".sms-main").onclick = go; on.querySelector("[data-go]")?.addEventListener("click", go); on.querySelector("[data-no]").onclick = off;
  let y = null; on.addEventListener("touchstart", e => { y = e.touches[0].clientY; }, { passive: true }); on.addEventListener("touchmove", e => { if (y !== null && y - e.touches[0].clientY > 26) { y = null; off(); } }, { passive: true });
  document.body.append(on); if (!m.still) { try { playBell(); } catch {} try { if (localStorage.getItem("jwt_bell_sound") !== "off" && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([60, 70, 60]); } catch {} }
  timer = setTimeout(off, m.stay || 11000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) next(); });
addEventListener("jwt:wake", () => setTimeout(next, 300)); addEventListener("jwt:rest", () => { if (!inside) return; document.querySelector(".sms")?.remove(); on = null; clearTimeout(timer); });
/* JWT is open but behind another window: the computer or phone itself shows it, when the person allowed that */
export async function outside(m) {
  if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return false;
  try { const r = await navigator.serviceWorker?.getRegistration(), o = { body: m.text, icon: root + "assets/icons/app/icon-192.png", badge: root + "assets/icons/app/monochrome-512.png", tag: m.id, ...(m.call ? { requireInteraction: true, renotify: true, vibrate: [400, 200, 400, 200, 400] } : {}), data: { url: m.url || root + "messages.html" } }; if (r) await r.showNotification(m.title, o); else new Notification(m.title, o); return true; } catch { return false; }
}

/* ---------- listening ---------- */
const framed = (() => { try { return parent !== self; } catch { return true; } })();
const LEADS = ["admin", "music_director", "super_admin"];
let me = null, db = null, team = [], mine = [];
const ms = t => t?.toMillis?.() || Date.now(), watchers = new Set();
export const watch = f => { watchers.add(f); f(team, mine); return () => watchers.delete(f); };
export const seenAt = () => Number(get("jwt_msg_seen") || 0);
/* tells the Super Admin that a message has reached this device, and that it was read. It is written into the person's own line of appUse */
const KINDOF = () => window.JWTAndroid ? "app" : matchMedia("(display-mode:standalone)").matches ? "installed" : /Mobi|Android|iPhone/.test(navigator.userAgent) ? "phone" : "computer";
let toldGot = 0, gotLater = 0; export const receipt = (who, seen, from) => { const w = who || me; if (!w) return; if (!seen && Date.now() - toldGot < 20000) { clearTimeout(gotLater); gotLater = setTimeout(() => receipt(who), 20500); return; } toldGot = Date.now(); setDoc(doc(db, "appUse", w.uid), { name: w.name.slice(0, 80), at: serverTimestamp(), ...(seen ? { devices: { [KINDOF()]: from ? { by: { [from]: Date.now() } } : { seen: Date.now() } } } : {}) }, { merge: true }).catch(() => {}); };
export const allSeen = () => { receipt(null, true);  put("jwt_msg_seen", Date.now()); count(); mine.filter(x => x.read !== true).forEach(x => readOne(x.id)); };
const readOne = id => updateDoc(doc(db, "notifications", me.uid, "items", id), { read: true, readAt: serverTimestamp() }).catch(() => {});
/* the messages of one sender are read when that sender is opened, the others stay new */
export const seenFrom = by => Math.max(seenAt(), Number((get("jwt_msg_by") || {})[by]) || 0);
export const openedFrom = (by, ids = []) => { if (by) put("jwt_msg_by", { ...(get("jwt_msg_by") || {}), [by]: Date.now() }); const rest = unread().length; if (!rest) put("jwt_msg_seen", Date.now()); if (by) { receipt(null, true, by); if (!rest) receipt(null, true); } ids.forEach(readOne); count(); };
addEventListener("storage", e => { if (["jwt_msg_seen", "jwt_msg_by"].includes(e.key) && me) count(); });
export const unread = () => team.filter(x => x.by !== me?.uid && ms(x.at) > seenFrom(x.by));
function count() {
  const t = unread(), n = t.length + mine.filter(x => x.read !== true).length; window.JWTTeamNews = { count: t.length, titles: t.map(x => x.title) }; dispatchEvent(new Event("jwt:msgs"));
  document.querySelectorAll("[data-msg-dot]").forEach(e => { e.hidden = !n; e.textContent = n > 99 ? "99" : n || ""; }); try { (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch?.(() => {}); } catch {} watchers.forEach(f => f(team, mine));
}
/* each message arrives once on a device, also when it came while JWT was closed */
function arrive(list, now) {
  const told = new Set(get("jwt_msg_told") || []), first = get("jwt_msg_since"); if (!first) put("jwt_msg_since", Date.now());
  const L = list.filter(x => !told.has(x.id)); L.forEach(x => told.add(x.id)); put("jwt_msg_told", [...told].slice(-200)); if (L.length) receipt(); if (!first || here === "messages.html") return;
  L.filter(x => x.when > first - 6e4 && Date.now() - x.when < 5 * 864e5).sort((a, b) => a.when - b.when).forEach(async x => { if (!await outside(x)) sms(x); });
}
/* a new song of the singers JWT follows, or a new video of our church. Once a week, all together */
async function newSongs() { const N = await import("./jwt-songs-news.js"), d = await N.fresh(), t = d?.told; if (!t || N.quiet() || here === "new-songs.html") return; arrive([{ id: t.id, kind: "song", title: t.t, text: t.b, when: t.at, url: link(t.u), go: () => { jump(link(t.u)); } }]); }
export async function start(database, who) {
  if (me) return; me = who; db = database; const only = framed && here === "messages.html"; if (framed && !only || ["music-director/projector.html", "music-director/remote-control.html"].includes(here)) return; if (!get("jwt_msg_seen")) put("jwt_msg_seen", Date.now() - 2 * 864e5);
  onSnapshot(query(collection(db, "notices"), orderBy("at", "desc"), limit(40)), s => { if (s.metadata.hasPendingWrites) return; team = s.docs.map(d => ({ id: d.id, ...d.data() })); arrive(team.filter(x => x.by !== me.uid).map(x => ({ id: "t" + x.id, kind: x.kind, title: x.title, text: x.text, when: ms(x.at), url: link(x.href), go: link(x.href) ? () => { jump(link(x.href)); } : () => { jump(root + "messages.html"); } }))); count(); }, () => {});
  onSnapshot(query(collection(db, "notifications", me.uid, "items"), orderBy("createdAt", "desc"), limit(30)), async s => {
    mine = s.docs.map(d => ({ id: d.id, ...d.data() })); const ok = await current();
    /* a reminder to update is finished as soon as this device has that version */
    mine.filter(x => x.kind === "update" && x.read !== true && ok && x.news && ok >= x.news).forEach(x => { x.read = true; readOne(x.id); });
    arrive(mine.filter(x => x.read !== true).map(x => ({ id: "m" + x.id, kind: x.kind === "update" ? "update" : KIND[x.kind] ? x.kind : "me", title: x.title || "JWT news", text: x.message || "", when: ms(x.createdAt), stay: x.kind === "update" ? 25000 : 0, still: !!document.getElementById("jwtBell"), act: x.kind === "update" ? "Update now" : "Open", url: link(x.href), read: () => readOne(x.id), go: () => x.kind === "update" ? window.JWTCheckUpdate?.() : jump(link(x.href) || root + "messages.html") }))); count();
  }, () => {});
  import("./jwt-alarm.js").then(m => m.run(me.uid)).catch(() => {}); if (only) return; setTimeout(() => newSongs().catch(() => {}), 7000); shareTeam().catch(() => {}); duty(); report(); setTimeout(() => mayRing().catch(() => {}), 9000); navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.jwtGo?.startsWith(root)) jump(e.data.jwtGo); }); setTimeout(() => import("./jwt-welcome.js").then(m => m.offer(db, me)).catch(() => {}), 600);
}

/* ---------- the days I lead, answers to the days I planned, and songs that wait for a teacher ---------- */
async function duty() {
  const boss = LEADS.includes(me.role), now = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), far = d => Math.round((new Date(d + "T12:00") - new Date(now + "T12:00")) / 864e5), nice = d => new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), to = (id, kind, title, text, href, when) => ({ id, kind, title, text, when, url: root + href, go: () => { jump(root + href); } });
  if (["teacher-workspace.html", "my-service.html"].includes(here)) return; const KN = { swahili: "Swahili service", international: "International service", crusade: "Open air crusade", convention: "Convention", marriage: "Marriage", appreciation: "Appreciation", special: "Special service", youth: "Youth service", prayer: "Prayer meeting" };
  onSnapshot(query(collection(db, "worshipDays"), where("date", ">=", now), orderBy("date"), limit(30)), s => { import("./jwt-alarm.js").then(m => m.days(s.docs.map(x => ({ id: x.id, ...x.data() })), me.uid)).catch(() => {}); const L = []; s.docs.forEach(x => { const d = x.data(), n = far(d.date), name = d.title || KN[d.kind] || "Service", mine = (d.slots || []).filter(p => p.uids.includes(me.uid)).map(p => p.part).join(", "), a = d.answers?.[me.uid]?.a;
    if (d.leaderUids?.includes(me.uid) && a !== "no" && n <= 3) L.push(to("r" + (n <= 1 ? 1 : 3) + x.id + d.date, "service", n === 0 ? "You lead worship today" : n === 1 ? "You lead worship tomorrow" : "You lead worship on " + nice(d.date), name + (d.time ? ", " + d.time : "") + ". Your part: " + mine + "." + (a ? "" : " Please answer: I can, or I cannot.") + (d.songs?.length ? "" : " Bring your songs."), "my-service.html#mine", Date.now()));
    const hears = me.role === "music_director" || !!get("jwt_home")?.teacher; if (d.by === me.uid || hears) Object.entries(d.answers || {}).forEach(([u, v]) => { if (u !== me.uid && (d.by === me.uid || v.a === "no")) { const who = (d.slots || []).map(p => p.names[p.uids.indexOf(u)]).find(Boolean) || "A leader"; L.push(to("a" + x.id + u + v.a, "service", who + (v.a === "yes" ? " can lead" : " cannot lead"), name + ", " + nice(d.date) + (v.note ? ". " + v.note : "") + (v.a === "no" ? ". Choose another person." : "."), "teacher-workspace.html#days", v.at)); } }); }); arrive(L); }, () => {});
  /* the offices and the media roles open more pages. This device keeps that for the menu */
  const seat = await getDoc(doc(db, "settings", "offices")).then(s => s.data() || {}, () => ({})), own = ["cp1", "cp2", "cp3", "sec", "tre"].find(k => seat[k] === me.uid), film = seat.media === me.uid || (get("jwt_me")?.teams || []).some(t => ["projector_operator", "sound_engineer", "media"].includes(t)), keep = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} }; keep("jwt_office", own || ""); keep("jwt_media", film ? "1" : ""); getDoc(doc(db, "settings", "away")).then(s => { keep("jwt_away_open", s.data()?.open === true ? "1" : ""); dispatchEvent(new Event("jwt:seat")); }, () => {}); dispatchEvent(new Event("jwt:seat"));
  /* overseers, and those who sit in their room */
  const eye = await getDoc(doc(db, "overseers", me.uid)).then(s => s.data() || null, () => null), sits = eye || me.role !== "super_admin" && boss || seat.cp1 === me.uid || seat.away && seat.cp2 === me.uid || seat.leadT === me.uid; keep("jwt_overseer", eye ? eye.serves ? "also" : "only" : ""); keep("jwt_room", sits ? "1" : ""); dispatchEvent(new Event("jwt:seat"));
  if (sits && here !== "overseers.html") onSnapshot(query(collection(db, "overseerRoom"), orderBy("at", "desc"), limit(5)), s => { let t = Date.now() - 864e5; try { t = Math.max(t, Number(localStorage.jwt_room_seen) || 0); } catch {} arrive(s.docs.filter(x => x.data().by !== me.uid && ms(x.data().at) > t).map(x => to("o" + x.id, "me", x.data().byName + " in the overseers' room", x.data().text.slice(0, 160), "overseers.html#room", ms(x.data().at)))); }, () => {});
  if (film && here !== "media.html") onSnapshot(query(collection(db, "mediaDays"), where("date", ">=", now), orderBy("date"), limit(20)), s => arrive(s.docs.filter(x => { const d = x.data(); return d.leaderUids?.includes(me.uid) && d.answers?.[me.uid]?.a !== "no" && far(d.date) <= 3; }).map(x => { const d = x.data(), n = far(d.date); return to("f" + (n <= 1 ? 1 : 3) + x.id + d.date, "service", n === 0 ? "You serve in media today" : n === 1 ? "You serve in media tomorrow" : "You serve in media on " + nice(d.date), (d.slots || []).filter(p => p.uids.includes(me.uid)).map(p => p.part).join(", ") + (d.time ? ", " + d.time : "") + ". " + (n <= 1 ? "Go through the list before the service." : d.answers?.[me.uid] ? "" : "Please answer: I can, or I cannot."), "media.html", Date.now()); })), () => {});
  /* who comes to the rehearsal today and tomorrow: the teachers and the Music Director hear it */
  if (me.role === "music_director" || (seat.teach || []).some(x => x.u === me.uid)) { const T = (e, w) => window.JWTLang?.now === "sw" ? w : e, S = { come: T("is coming", "anakuja"), way: T("is on the way", "yuko njiani"), late: T("will be late", "atachelewa"), no: T("cannot come", "hataweza kuja") }, d1 = new Date(Date.parse(now + "T12:00Z") + 864e5).toISOString().slice(0, 10);
    [now, d1].forEach(d => onSnapshot(collection(db, "rehearsalNotes", d, "people"), s => arrive(s.docs.filter(x => x.id !== me.uid && S[x.data().say] && x.data().at).map(x => { const v = x.data(); return { ...to("h" + d + x.id + v.say, "rehearsal", v.name + " " + S[v.say], [v.why, T("Rehearsal, ", "Mazoezi, ") + nice(d)].filter(Boolean).join(". "), "messages.html", ms(v.at)), url: root + "messages.html#t=reh", go: () => { jump(root + "messages.html#t=reh"); } }; })), () => {})); }
  const judge = boss || await getDoc(doc(db, "settings", "songProposals")).then(s => (s.data()?.teacherUids || []).includes(me.uid), () => false);
  if (!boss && !judge && !await getDoc(doc(db, "jwtTeachers", me.uid)).then(s => s.data()?.status === "active", () => false)) return;
  onSnapshot(query(collection(db, "songProposals"), where("status", "==", "pending"), limit(60)), async s => { const L = s.docs.filter(x => x.data().memberUid !== me.uid); if (!L.length) return; const { keyOf } = await import("./jwt-song-key.js"), old = {}; for (const k of new Set(L.map(x => keyOf(x.data().title)))) old[k] = await getDoc(doc(db, "songUse", k)).then(d => d.data()?.lastOn, () => ""); arrive(L.filter(x => x.data().dayId || old[keyOf(x.data().title)]).map(x => { const p = x.data(), again = old[keyOf(p.title)]; if (again) return to("q" + x.id, "song", "Repeated song: " + p.title, p.memberName + " brought it" + (p.serviceDate ? " for " + nice(p.serviceDate) : "") + ". It was used on " + nice(again) + (p.reason ? ".\nWhy: " + p.reason : "."), "song-proposals.html#review", ms(p.createdAt)); return to("p" + x.id, "song", p.memberName + " brought a song", p.title + (p.part ? ", " + p.part : "") + (p.serviceDate ? ", " + nice(p.serviceDate) : "") + ". A teacher answers first.", "song-proposals.html#review", ms(p.createdAt)); })); }, () => {});
  /* the app stopped a song */
  if (here !== "song-proposals.html") onSnapshot(query(collection(db, "repeatAlerts"), where("status", "==", "blocked"), limit(30)), s => arrive(s.docs.filter(x => x.data().memberUid !== me.uid).map(x => { const a = x.data(); return to("z" + x.id, "song", "Stopped, repeated song: " + a.title, a.memberName + " wanted it for " + nice(a.date) + (a.lastOn ? ". It was used on " + nice(a.lastOn) : "") + "." + (a.reason ? "\nWhy: " + a.reason : "") + (boss ? "\nYou may let it in, or let it rest." : ""), "song-proposals.html#stopped", ms(a.at)); })), () => {});
}
/* teachers may not read the accounts, so a leader's device gives them the names and the roles only */
export async function shareTeam(now) {
  if (!LEADS.includes(me?.role) || !navigator.onLine || !now && Date.now() - (get("jwt_team_at") || 0) < 36e5) return;
  const [U, T, E] = await Promise.all([getDocs(query(collection(db, "users"), where("status", "==", "active"))), getDocs(query(collection(db, "jwtTeacherPublic"), where("isTeacher", "==", true))), getDocs(collection(db, "overseers")).catch(() => ({ docs: [] }))]), people = {}, leads = [], bosses = [], apart = new Set(E.docs.filter(d => d.data().account && !d.data().serves).map(d => d.id));
  U.docs.forEach(d => { const u = d.data(); if (u.deviceType !== "projector" && !apart.has(d.id)) people[d.id] = { n: String(u.displayName || "JWT member").slice(0, 80), t: Array.isArray(u.memberTypes) ? u.memberTypes : [] }; if (LEADS.includes(u.role)) leads.push(d.id); if (u.role === "super_admin") bosses.push(d.id); });
  await setDoc(doc(db, "settings", "team"), { people, leads, bosses, teachers: T.docs.map(d => d.id), by: me.uid, at: serverTimestamp() }); put("jwt_team_at", Date.now());
}

/* ---------- telling the team ---------- */
/* also rings the devices where JWT is closed */
export const ringOut = (what, o) => import("./jwt-push.js").then(p => p.ring(what, o)).catch(() => 0);
/* once: this device may ring when JWT is closed */
async function mayRing() { const P = await import("./jwt-push.js"), s = P.state(); if (s === "on" || s === "ask") { const now = await P.start(false).catch(() => s); if (now === "on") return; } if (!(s === "ask" || s === "old" && P.APP_READY) || get("jwt_ring_asked") || document.querySelector("dialog[open]")) return; put("jwt_ring_asked", Date.now()); const T = (e, w) => window.JWTLang?.now === "sw" ? w : e;
  sms({ kind: "notice", still: true, stay: 40000, title: T("Let JWT ring when it is closed", "JWT ilie hata ikiwa imefungwa"), text: s === "old" ? T("It needs the new JWT app, one time.", "Inahitaji app mpya ya JWT, mara moja.") : T("Messages come like an SMS, also when JWT is not open.", "Ujumbe unakuja kama SMS, hata JWT ikiwa haijafunguliwa."), act: s === "old" ? T("Get it", "Ipate") : T("Allow", "Ruhusu"), go: () => s === "old" ? window.JWTAndroid.getApp() : allowRing(P) }); }
/* after Allow the same card stays and says what happens, until this device rings or the reason is known */
function allowRing(P) {
  const T = (e, w) => window.JWTLang?.now === "sw" ? w : e, A = window.JWTAndroid, card = document.createElement("section"); on?.remove(); clearTimeout(timer); on = card; card.className = "sms k-notice"; card.dataset.nohelp = "ring"; card.setAttribute("role", "status"); document.body.append(card);
  let turn = 0; const off = () => { turn++; removeEventListener("focus", back, true); document.removeEventListener("visibilitychange", back); card.remove(); if (on === card) { on = null; setTimeout(next, 500); } }, seeAll = () => { off(); jump(root + "messages.html#ring"); };
  const put_ = (title, text, ...B) => { card.innerHTML = `<div class="sms-main"><span class="sms-face">${ico(KIND.notice[0])}</span><span class="sms-say"><small>JWT Hub</small><b>${esc(title)}</b><span>${esc(text)}</span></span></div><div class="sms-do"></div>`; B.forEach(([t, f, main]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (main) b.dataset.go = ""; b.onclick = f; card.lastChild.append(b); }); };
  const close = [T("Close", "Funga"), off], set = A?.pushSettings ? [[T("Open the settings", "Fungua mipangilio"), () => A.pushSettings(), 1]] : [];
  let shut = false; const back = () => { if (shut && !document.hidden && (A ? A.pushAllowed() : Notification.permission === "granted")) run(); };
  const run = async () => { const mine = ++turn; shut = false; put_(T("One moment", "Subiri kidogo"), T("JWT is getting ready to ring on this device.", "JWT inajiandaa kuita kwenye kifaa hiki."), close); let r, why = "";
    try { r = await P.start(true, k => { if (mine !== turn) return; if (k === "allow") put_(T("Press Allow once more", "Bonyeza Ruhusu mara nyingine"), A ? T("The phone asks you too. Press Allow in its window, or switch on the notifications of JWT Hub.", "Simu nayo inakuuliza. Bonyeza Ruhusu kwenye dirisha lake, au washa arifa za JWT Hub.") : T("The browser asks you too. If you see no window, press the sign beside the address at the top, then Notifications, then Allow.", "Kivinjari nacho kinakuuliza. Usipoona dirisha, bonyeza alama iliyo kando ya anwani juu, kisha Arifa, kisha Ruhusu."), ...set, close); else put_(T("Allowed. One moment", "Imeruhusiwa. Subiri kidogo"), T("JWT is putting this device on the list. This can take half a minute.", "JWT inaweka kifaa hiki kwenye orodha. Inaweza kuchukua nusu dakika."), close); }); } catch (e) { why = e.message || String(e); }
    if (mine !== turn) return; if (r === "on") { put_(T("Done. This device rings now", "Tayari. Kifaa hiki kinaita sasa"), T("Messages come also when JWT is closed. You can hear a test now.", "Ujumbe unakuja hata JWT ikiwa imefungwa. Unaweza kusikia jaribio sasa."), [T("Test it", "Jaribu"), seeAll, 1], close); return; }
    if (why) return put_(T("It is allowed, but it stopped here", "Imeruhusiwa, lakini imekwama hapa"), why, [T("Try again", "Jaribu tena"), run, 1], [T("See every step", "Ona kila hatua"), seeAll], close);
    shut = true; put_(T("Notifications are still off", "Arifa bado zimezimwa"), A ? T("Open the settings and switch on the notifications of JWT Hub. Then come back, and JWT continues by itself.", "Fungua mipangilio na uwashe arifa za JWT Hub. Kisha rudi, na JWT itaendelea yenyewe.") : T("Press the sign beside the address at the top, then Notifications, then Allow. Then try again.", "Bonyeza alama iliyo kando ya anwani juu, kisha Arifa, kisha Ruhusu. Kisha jaribu tena."), ...(set.length ? set : [[T("Try again", "Jaribu tena"), run, 1]]), close); };
  addEventListener("focus", back, true); document.addEventListener("visibilitychange", back); run();
}
export const day = () => new Date().toISOString().slice(0, 10);
const whoAmI = () => me || import("./jwt-help.js").then(m => m.ready).catch(() => null);
export async function tell(o) {
  await whoAmI(); if (!me || !["admin", "music_director", "super_admin"].includes(me.role) && !(me.role === "team_admin" && o.kind === "notice")) return false;
  const d = { kind: KIND[o.kind] ? o.kind : "notice", title: String(o.title).slice(0, 80), text: String(o.text || "").slice(0, 400), href: String(o.href || "").slice(0, 120), by: me.uid, byName: me.name.slice(0, 80), at: serverTimestamp() };
  const ref = o.id ? doc(db, "notices", String(o.id).replace(/[^\w-]/g, "_").slice(0, 100)) : doc(collection(db, "notices")), job = setDoc(ref, d); if (navigator.onLine) { await job; ringOut("notice", { id: ref.id }); } else job.catch(() => {}); return true;
}
const names = L => L.slice(0, 6).map(s => s.title + (s.key ? ", key " + s.key : "")).join("\n") + (L.length > 6 ? "\nand " + (L.length - 6) + " more" : "");
export async function tellSongs(added, changed) {
  const href = "member-dashboard.html#songs";
  if (added.length === 1) await tell({ kind: "song", id: "song-" + added[0].id, title: "New song: " + added[0].title, text: [added[0].artist, added[0].key ? "Key " + added[0].key : "", "Open it and start to learn it."].filter(Boolean).join(". "), href });
  else if (added.length) await tell({ kind: "song", title: added.length + " new songs", text: names(added), href });
  if (changed.length === 1) { const c = changed[0], k = c.what.includes("key") && c.key; await tell({ kind: "song", id: "change-" + c.id + "-" + day(), title: "Song changed: " + c.title, text: (k ? "The new key is " + c.key + ". " : "") + (c.what.filter(w => w !== "key" || !k).length ? "New " + c.what.filter(w => w !== "key" || !k).join(", ") + ". " : "") + "Look at it before you practise.", href }); }
  else if (changed.length) await tell({ kind: "song", title: changed.length + " songs changed", text: names(changed), href });
}
export const toOne = async (uid, o) => { if (!await whoAmI()) return; const r = await addDoc(collection(db, "notifications", uid, "items"), { title: o.title.slice(0, 80), message: o.text.slice(0, 900), kind: o.kind || "me", ...(o.href ? { href: o.href } : {}), ...(o.news ? { news: o.news } : {}), read: false, createdAt: serverTimestamp() }); if (o.kind !== "update") ringOut("one", { id: r.id, to: uid, title: o.title, text: o.text, href: o.href || "" }); return r; };

/* ---------- which version this device has ---------- */
let have = null; const current = async () => { if (have !== null) return have; try { have = (await (await fetch(root + "assets/whats-new.json")).json()).news[0].id; } catch { have = ""; } return have; };
async function report() {
  const news = await current(); if (!news || !navigator.onLine) return; const A = window.JWTAndroid, kind = A ? "app" : matchMedia("(display-mode:standalone)").matches ? "installed" : /Mobi|Android/i.test(navigator.userAgent) ? "phone" : "computer", was = get("jwt_told_version") || {};
  if (was.uid === me.uid && was.news === news && Date.now() - was.at < 864e5) return;
  setDoc(doc(db, "appUse", me.uid), { name: me.name.slice(0, 80), at: serverTimestamp(), devices: { [kind]: { news, app: String(A?.version?.() || "").slice(0, 20), at: Date.now() } } }, { merge: true }).then(() => put("jwt_told_version", { uid: me.uid, news, at: Date.now() })).catch(() => {});
}
export const setWelcome = v => setDoc(doc(db, "appUse", me.uid), { name: me.name.slice(0, 80), welcome: v, at: serverTimestamp() }, { merge: true });
export const getUse = async () => (await getDoc(doc(db, "appUse", me.uid))).data() || {};
