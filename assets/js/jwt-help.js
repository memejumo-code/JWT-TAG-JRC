/* Contact the Super Admin: a private chat, and help on this person's own JWT page.
   The person agrees first, sees a clear sign while it is on, and can stop at once.
   Only the JWT page is shown, never the rest of the phone, and passwords are never sent. */
import { auth, db, myProfile, remembered } from "../../firebase-config.js";
import { getDoc, collection, doc, setDoc, deleteDoc, getDocs, onSnapshot, query, where, orderBy, limitToLast, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const root = new URL("../../", import.meta.url).href, here = location.href.split(/[?#]/)[0].slice(root.length) || "index.html";
const ico = n => `<svg class="ico" aria-hidden="true"><use href="${root}assets/icons/jwt-icons.svg#${n}"/></svg>`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SHARE = "jwt_share", get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const when = t => { const d = t?.toDate?.() || new Date(), today = d.toDateString() === new Date().toDateString(); return d.toLocaleString([], today ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
export const bubbles = (docs, mine, tick) => docs.map(d => { const m = d.data({ serverTimestamps: "estimate" }), me = m.by === mine; return `<li class="${me ? "me" : ""}"><p>${esc(m.text).replace(/\n/g, "<br>")}</p><small>${me ? "" : esc(m.byName) + ", "}${d.metadata?.hasPendingWrites ? navigator.onLine ? "sending" : "waits for internet" : when(m.at)}${me && tick && !d.metadata?.hasPendingWrites ? tick(m) : ""}</small></li>`; }).join("");

/* how far a message of mine has come: read, got (it is on the other device) or sent. after is the time of the last answer, so all before it was read */
const mill = t => t?.toMillis?.() || Number(t) || 0;
export function reached(c, m, my, boss, use, after = 0) {
  const at = mill(m.at) || Date.now(), [flag, got, read] = boss ? ["newForMember", "gotMember", "readMember"] : ["newForAdmin", "gotAdmin", "readAdmin"]; if (!c) return "sent";
  if (after > at || mill(c[read]) >= at || !(c[flag] && c.lastBy === my)) return "read"; return Math.max(mill(c[got]), mill(use?.at)) >= at - 500 ? "got" : "sent";
}
const TK = '<svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><path d="M1.5 6.5l3.5 3.5L14 1.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ticks = (c, docs, my, boss, use) => { const after = Math.max(0, ...docs.map(d => d.data({ serverTimestamps: "estimate" })).filter(m => m.by !== my).map(m => mill(m.at))), sw = window.JWTLang?.now === "sw", W = { read: sw ? "Imesomwa" : "Read", got: sw ? "Imefika" : "Delivered", sent: c?.[boss ? "gotMember" : "gotAdmin"] || use ? sw ? "Imetumwa, haijafika bado" : "Sent, not there yet" : sw ? "Imetumwa" : "Sent" }; return m => { const k = reached(c, m, my, boss, use, after); return `<span class="tk ${k === "read" ? "seen" : k}">${TK}${k === "sent" ? "" : TK}${W[k]}</span>`; }; };
/* this device writes that a message has come, or was read. When the database does not know these marks yet, it is asked once and not again */
let canMark = true; const marked = new Map();
export const mark = (id, what, c) => { const boss = me?.boss, k = (what === "read" ? "read" : "got") + (boss ? "Admin" : "Member"), at = mill(c?.lastAt); if (!canMark || !me || !c || c.lastBy === me.uid || mill(c[k]) >= at || marked.get(id + k) === at) return; marked.set(id + k, at); setDoc(doc(db, "supportChats", id), { [k]: serverTimestamp() }, { merge: true }).catch(e => { if (e?.code === "permission-denied") canMark = false; }); };
/* a small card without a sound, when the other side has read what I wrote */
const WR = "jwt_wait_read", waitRead = (id, n) => { const o = get(WR) || {}; o[id] = String(n || ""); put(WR, o); }, noWait = id => { const o = get(WR) || {}; if (!(id in o)) return null; const n = o[id]; delete o[id]; put(WR, o); return n; };
const readCard = (n, go) => notice?.sms({ kind: "chat", still: true, stay: 6000, title: window.JWTLang?.now === "sw" ? (n || "Msimamizi Mkuu") + " amesoma ujumbe wako" : (n || "The Super Admin") + " has read your message", text: "", act: window.JWTLang?.now === "sw" ? "Fungua" : "Open", go });
/* without internet, on a phone: the words go along to Messages, the one page that sends by SIM or opens the SMS of the phone. True when they went */
export const bySim = (person, text) => { const A = window.JWTAndroid; if (navigator.onLine || !(A?.simKey && A.simState && A.simState() !== "none") && !/iPhone|iPod|Android.*Mobile/.test(navigator.userAgent)) return false; try { sessionStorage.setItem("jwt_sim_say", JSON.stringify({ c: person, t: text })); } catch { return false; } const u = root + "messages.html#c=" + person; if (window.JWTShell?.go && document.documentElement.classList.contains("jwt-shelled")) window.JWTShell.go(u); else location.href = u; return true; };
/* one message, and the line that stands in the list of chats */
export function send(person, name, text, by, byName, boss, more = {}) {
  const b = writeBatch(db), chat = doc(db, "supportChats", person);
  b.set(doc(collection(chat, "messages")), { by, byName: String(byName).slice(0, 80), text: text.slice(0, 2000), page: here, at: serverTimestamp() });
  b.set(chat, { name: String(name).slice(0, 80), lastText: text.slice(0, 160), lastBy: by, lastAt: serverTimestamp(), [boss ? "newForMember" : "newForAdmin"]: true, ...more }, { merge: true });
  const done = b.commit(); waitRead(person, boss ? name : "");
  /* the other side hears it also when JWT is closed. A page that shares its screen loads again, so it waits a little for the ring */
  return done.then(() => { const r = import("./jwt-push.js").then(p => p.ring("chat", { id: person, call: more.sharing === true })).catch(() => 0); if (more.sharing === true) return Promise.race([r, new Promise(f => setTimeout(f, 3500))]); });
}

let notice = null, me = null, chat = null, box = null, stopList = null, live = null, boss = { at: 0, name: "" }, bar = null;
const css = document.createElement("link"); css.rel = "stylesheet"; css.href = root + "assets/css/jwt-help-me.css"; document.head.append(css);
const own = e => { e.dataset.nohelp = ""; return e; };

/* ---------- who I am, and what waits for me ---------- */
export const ready = (async () => {
  const early = remembered(); await (early ? 0 : auth.authStateReady?.()); const u = early?.user || auth.currentUser; if (!u) return null;
  const s = early?.profile || await myProfile(u).catch(() => null), p = s?.exists() ? s.data() : null; if (p?.status !== "active") return null;
  me = { uid: u.uid, name: p.displayName || u.displayName || u.email || "JWT member", role: String(p.role || "member").toLowerCase(), boss: String(p.role).toLowerCase() === "super_admin" };
  /* inside the app one page stays and watches for messages. The pages it opens do not watch a second time, that would load a small phone */
  let framed = false; try { framed = parent !== self && !!parent.JWTShell; } catch {} if (framed && /^(my-service|service-day|service-book|song-book|media)\.html$/.test(here)) return me;
  import("./jwt-notice.js").then(n => { notice = n; n.start(db, me); }).catch(() => {}); if (!framed) me.boss ? watchAll() : watchMine(); return me;
})();
const dot = n => { document.querySelectorAll("[data-help-dot]").forEach(e => { e.hidden = !n; e.textContent = n || ""; }); dispatchEvent(new CustomEvent("jwt:help", { detail: n })); };
function toast(title, text, go) {
  if (document.hidden && notice) notice.outside({ id: "chat", title, text, url: root + (me?.boss ? "support.html" : "messages.html") });
  if (notice) return notice.sms({ kind: "chat", title, text, go, stay: 15000 }); document.querySelector(".help-toast")?.remove(); const t = own(document.createElement("button")); t.type = "button"; t.className = "help-toast"; t.innerHTML = ico("chat") + `<span><b>${esc(title)}</b><small>${esc(text)}</small></span>`;
  t.onclick = () => { t.remove(); go(); }; document.body.append(t); setTimeout(() => t.remove(), 9000);
}
const jump = u => { const s = window.JWTShell; s?.full?.() || document.documentElement.classList.contains("jwt-shelled") ? s.go(u) : location.href = u; };
/* A member asks for help on the screen: it rings like a telephone on every page of the Super Admin, until it is answered, put off, or the member stops */
function watchCalls() {
  let calls = [], card = null, rung = 0, first = 0, shown = "", title = "", outsideAt = 0; const DONE = "jwt_call_done", done = () => get(DONE) || [], over = c => done().includes(c.sid) || Date.now() - c.at > WAIT;
  const put_ = sid => { put(DONE, [...done(), sid].slice(-30)); paint(); }, off = () => { card?.remove(); card = null; shown = ""; if (title) { document.title = title; title = ""; } };
  const paint = async () => {
    const L = calls.filter(c => !over(c)), c = L[0]; if (!c) return off();
    if (document.hidden && notice && Date.now() - outsideAt > 60000) { outsideAt = Date.now(); notice.outside({ id: "call" + c.sid, call: true, title: c.name + " needs help on the screen", text: "Open JWT and press Help now.", url: root + "support.html#" + c.id }); }
    if (notice?.quiet?.() && here !== "support.html") { card?.remove(); card = null; shown = ""; return; }
    if (shown !== c.sid) { off(); shown = c.sid; first = Date.now(); rung = 0; title = document.title; document.title = "Help: " + c.name;
      card = own(document.createElement("section")); card.className = "help-call"; card.setAttribute("role", "alertdialog"); card.setAttribute("aria-label", "A member asks for help"); card.innerHTML = `<div class="hc-top"><span class="hc-face">${ico("screen")}</span><div><b>${esc(c.name)}</b><p>${L_("needs help on the screen", "anahitaji msaada kwenye skrini")}</p><small></small></div></div><div class="hc-do"><button type="button" class="yes">${L_("Help now", "Msaidie sasa")}</button><button type="button" class="no">${L_("Not now", "Si sasa")}</button></div>`;
      card.querySelector(".yes").onclick = () => { put("jwt_join", c.id); put_(c.sid); if (here === "support.html") { location.hash = "#" + c.id; dispatchEvent(new Event("jwt:join")); } else jump(root + "support.html#" + c.id); }; card.querySelector(".no").onclick = () => put_(c.sid); document.body.append(card); }
    const m = Math.floor((Date.now() - c.at) / 60000); card.querySelector("small").textContent = (m < 1 ? L_("Asks now", "Anaomba sasa") : L_("Waiting for " + m + (m === 1 ? " minute" : " minutes"), "Anasubiri dakika " + m)) + (L.length > 1 ? ". " + L_(L.length - 1 + " more", "Na wengine " + (L.length - 1)) : "");
    if (Date.now() - rung > (Date.now() - first < 120000 ? 6000 : 30000)) { rung = Date.now(); import("./jwt-bell.js").then(b => b.playBell()).catch(() => {}); try { if (localStorage.getItem("jwt_bell_sound") !== "off" && navigator.userActivation?.hasBeenActive) navigator.vibrate?.([300, 150, 300]); } catch {} }
  };
  onSnapshot(query(collection(db, "supportChats"), where("sharing", "==", true)), async s => {
    const L = await Promise.all(s.docs.map(async d => { const v = (await getDoc(doc(db, "supportLive", d.id)).catch(() => null))?.data(); return v?.state === "on" ? { id: d.id, name: d.data().name || "A member", sid: v.sid, at: v.at?.toMillis?.() || Date.now() } : null; })); calls = L.filter(Boolean).sort((a, b) => a.at - b.at); paint();
  }, () => {});
  setInterval(() => { if (calls.length || card) paint(); }, 2000); addEventListener("jwt:called", e => put_(e.detail)); document.addEventListener("visibilitychange", paint);
}
const L_ = (e, s) => window.JWTLang?.now === "sw" ? s : e;
/* the chat that is open on the Messages page needs no card */
const chatOpen = id => { if (document.hidden) return false; if (window.JWTChatOpen === id) return true; try { return [...document.querySelectorAll("iframe")].some(f => f.offsetParent && f.contentWindow?.JWTChatOpen === id); } catch { return false; } };
function watchAll() {
  watchCalls(); let known = null;
  onSnapshot(query(collection(db, "supportChats"), where("newForMember", "==", true)), async s => { if (s.metadata.hasPendingWrites) return; const L = new Set(s.docs.map(d => d.id)); for (const id of Object.keys(get(WR) || {})) if (!L.has(id)) { const c = (await getDoc(doc(db, "supportChats", id)).catch(() => null))?.data(); if (!c || c.newForMember) continue; const n = noWait(id); if (n !== null && c.lastBy === me.uid && !chatOpen(id)) readCard(n, () => jump(root + "messages.html#c=" + id)); } }, () => {});
  onSnapshot(query(collection(db, "supportChats"), where("newForAdmin", "==", true)), s => {
    s.docs.forEach(d => mark(d.id, "got", d.data())); if (here === "support.html") return; dot(s.size); const L = s.docs.map(d => [d.id + (d.data().lastAt?.toMillis?.() || ""), d]), n = known && L.find(([k]) => !known.has(k)); known = new Set(L.map(([k]) => k));
    if (n && !n[1].data().sharing && !chatOpen(n[1].id)) toast(n[1].data().name + " wrote to you", n[1].data().lastText, () => jump(root + "support.html#" + n[1].id));
  }, () => {});
}
function watchMine() {
  let last = null;
  onSnapshot(doc(db, "supportChats", me.uid), s => {
    chat = s.exists() ? s.data() : null; if (chat && !s.metadata.hasPendingWrites) mark(me.uid, "got", chat); if (chat && (chat.lastBy !== me.uid || !chat.newForAdmin) && (get(WR) || {})[me.uid] !== undefined) { noWait(me.uid); if (chat.lastBy === me.uid && !(box && !box.hidden && tab === "boss") && !chatOpen(me.uid)) readCard("", () => jump(root + "messages.html#c=" + me.uid)); } redraw(); const open = box && !box.hidden && tab === "boss" || chatOpen(me.uid), n = !!chat?.newForMember;
    if (n && !s.metadata.hasPendingWrites) setDoc(doc(db, "appUse", me.uid), { name: me.name.slice(0, 80), at: serverTimestamp() }, { merge: true }).catch(() => {}); if (n && open) seen(); dot(n && !open ? 1 : 0);
    const k = chat?.lastAt?.toMillis?.(); if (n && !open && k !== last && !s.metadata.hasPendingWrites) toast("The Super Admin answered", chat.lastText, () => openHelp()); last = k;
  }, () => {});
  onSnapshot(doc(db, "supportLive", me.uid, "boss", "now"), s => {
    const b = s.data(); if (!b) return; const fresh = !b.at || Date.now() - b.at.toMillis() < 90000; if (!fresh) return;
    if (b.ask && !live) { if (get("jwt_ask") !== b.sid) { put("jwt_ask", b.sid); askMe(b.name); } return; }
    if (live && b.sid === live.sid) { const first = !boss.at; boss = { at: Date.now(), name: b.name }; if (first) { dirty = true; paintBar(); } }
  }, () => {});
  const s = get(SHARE); if (s && s.uid === me.uid && Date.now() - s.from < LONG) join(s); else if (s) put(SHARE, null);
}
const seen = () => { mark(me.uid, "read", chat); setDoc(doc(db, "supportChats", me.uid), { newForMember: false }, { merge: true }).catch(() => {}); }; let redraw = () => {};

/* ---------- the chat ---------- */
function build() {
  box = own(document.createElement("section")); box.className = "help-box"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Contact the Super Admin");
  box.innerHTML = `<header><div class="help-tabs" role="tablist" aria-label="Who helps"><button type="button" role="tab" data-to="bot">${ico("ear")}<span>${L("Helper", "Msaidizi")}</span></button><button type="button" role="tab" data-to="boss">${ico("shield")}<span>${L("Super Admin", "Msimamizi Mkuu")}</span><i data-help-dot hidden></i></button></div><button type="button" class="help-x" aria-label="Close">${ico("close")}</button></header>
   <ol class="help-list" id="helpBot" aria-live="polite"></ol><p class="help-hint" data-for="bot">${L("Answers can be wrong. Do not write passwords or private details.", "Majibu yanaweza kukosea. Usiandike nywila wala mambo ya siri.")}</p>
   <p class="help-hint top" data-for="boss">${L("Only you and the Super Admin can read this chat.", "Wewe na Msimamizi Mkuu tu ndio mnaosoma hapa.")}</p><div class="help-reach" data-for="boss" hidden></div><ol class="help-list" id="helpBoss" data-for="boss" aria-live="polite"></ol>
   <div class="help-share" data-for="boss"><button type="button" data-share>${ico("screen")}<span><b>Get help on my screen</b><small>The Super Admin sees this JWT page and can show you where to press.</small></span></button></div>
   <form><textarea rows="1" maxlength="2000" placeholder="Write your question" aria-label="Your message"></textarea><button type="submit"><span>Send</span>${ico("arrow")}</button></form>`;
  document.body.append(box); const T = box.querySelector("textarea");
  box.querySelector(".help-x").onclick = () => close(); box.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
  T.oninput = () => { T.style.height = "auto"; T.style.height = Math.min(140, T.scrollHeight) + "px"; };
  T.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); box.querySelector("form").requestSubmit(); } };
  box.querySelector("form").onsubmit = e => { e.preventDefault(); const t = T.value.trim(); if (!t || !me && tab === "boss") return; T.value = ""; T.style.height = "auto"; tab === "bot" ? askBot?.(t) : write(t); };
  box.querySelector(".help-tabs").onclick = e => { const b = e.target.closest("[data-to]"); if (b) to(b.dataset.to); };
  box.querySelector("[data-share]").onclick = () => live ? end("me") : agree();
}
const L = (e, s) => window.JWTLang?.now === "sw" ? s : e; let tab = "bot", askBot = null, stopReach = null;
/* the helper answers by itself, the other side is the chat with the Super Admin */
function to(k, text) {
  if (k === "boss" && me?.boss) { close(); jump(root + "support.html"); return; }
  tab = k; box.dataset.tab = k; box.querySelectorAll("[data-to]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.to === k))); const T = box.querySelector("textarea"); T.placeholder = k === "bot" ? L("Ask how something works", "Andika swali lako") : L("Write to the Super Admin", "Mwandikie Msimamizi Mkuu"); T.setAttribute("aria-label", T.placeholder);
  if (text) { T.value = text; T.dispatchEvent(new Event("input")); } if (matchMedia("(pointer:fine)").matches || text) T.focus();
  if (k === "bot") { if (!askBot) import("./jwt-helper.js").then(m => { askBot = m.mount(box.querySelector("#helpBot"), me, q => to("boss", q)); }).catch(() => to("boss")); } else { if (chat?.newForMember) seen(); reach(); const l = box.querySelector("#helpBoss"); l.scrollTop = 1e6; }
}
/* phone, WhatsApp and email, when the Super Admin has written them */
function reach() { if (stopReach || !me) return; stopReach = onSnapshot(doc(db, "settings", "offices"), s => { const c = s.data()?.contact, h = box.querySelector(".help-reach"), n = String(c?.phone || "").replace(/[^\d+]/g, ""), w = String(c?.wa || "").replace(/\D/g, "").replace(/^0/, "255"); h.innerHTML = [n && `<a href="tel:${esc(n)}">${ico("phone")}${L("Call", "Piga simu")}</a>`, w && `<a href="https://wa.me/${esc(w)}" target="_blank" rel="noopener">${ico("chat")}WhatsApp</a>`, c?.email && `<a href="mailto:${esc(c.email)}">${ico("notes")}${L("Email", "Barua pepe")}</a>`].filter(Boolean).join(""); h.hidden = !h.innerHTML; }, () => {}); }
/* the first message makes the chat, so it carries everything the list needs */
const write = (t, more) => !more?.sharing && bySim(me.uid, t) ? Promise.resolve() : send(me.uid, me.name, t, me.uid, me.name, false, { ...(chat ? {} : { newForMember: false, sharing: false }), ...more }).catch(e => say(e?.code === "permission-denied" ? "The message was not accepted. Sign in again and try once more." : "The message was not sent. Try again."));
const say = t => { const L = box?.querySelector("#helpBoss"); if (!L) return; L.querySelector(".help-note")?.remove(); L.insertAdjacentHTML("beforeend", `<li class="help-note">${esc(t)}</li>`); L.scrollTop = 1e6; };
export async function openHelp() {
  const m = await ready; 
  if (!box) build(); box.hidden = false; document.documentElement.classList.add("help-open"); const L = box.querySelector("#helpBoss");
  if (m?.boss) { box.dataset.boss = "1"; box.querySelector("[data-to=boss] span").textContent = window.JWTLang?.now === "sw" ? "Maswali ya wanachama" : "Members' questions"; to("bot"); return; }
  to(chat?.newForMember ? "boss" : tab);
  if (!m) { L.innerHTML = '<li class="help-note">Sign in to JWT first, then you can write to the Super Admin.</li>'; box.querySelector(".help-share").hidden = true; return; }
  paintShare();
  stopList ||= onSnapshot(query(collection(db, "supportChats", me.uid, "messages"), orderBy("at"), limitToLast(60)), s => { redraw = () => { L.innerHTML = bubbles(s.docs, me.uid, ticks(chat, s.docs, me.uid, false)) || '<li class="help-note">Ask anything about JWT: a page that does not work, your role, a song, or an idea. The answer comes here.</li>'; L.scrollTop = 1e6; }; redraw(); }, () => say("The chat could not be opened. Check your internet."));
}
const close = () => { box.hidden = true; document.documentElement.classList.remove("help-open"); };
const paintShare = () => { const b = box?.querySelector("[data-share]"); if (!b) return; b.classList.toggle("on", !!live); b.querySelector("b").textContent = live ? "Stop sharing" : "Get help on my screen"; b.querySelector("small").textContent = live ? "The Super Admin will not see this page any more." : "The Super Admin sees this JWT page and can show you where to press."; };

/* ---------- agreeing ---------- */
function card(title, text, yes, no, go, drop) {
  document.querySelector(".help-ask")?.remove(); const d = own(document.createElement("dialog")); d.className = "help-ask";
  d.innerHTML = `<h2>${esc(title)}</h2>${text}<div><button type="button" class="yes">${esc(yes)}</button><button type="button" class="no">${esc(no)}</button></div>`;
  document.body.append(d); const off = () => { d.close(); d.remove(); }; d.querySelector(".yes").onclick = () => { off(); go(); }; d.querySelector(".no").onclick = () => { off(); drop?.(); }; d.addEventListener("cancel", () => setTimeout(() => d.remove())); d.showModal();
}
const WHAT = "<ul><li>The Super Admin sees your JWT pages, and can point at a button or press it for you.</li><li>Nothing else on this device is seen. Passwords are never shown.</li><li>A red line stays on the page. Press Stop at any time.</li></ul>";
const agree = () => { if (!navigator.onLine) return say("Help on the screen needs internet. You can still write, and it is sent later."); card("Share your JWT screen?", WHAT, "Share my screen", "Not now", () => begin()); };
const askMe = name => card(name + " asks to see your JWT screen", WHAT, "Allow", "No", () => begin(), () => write("I do not want to share my screen now."));

/* ---------- sharing ---------- */
const LONG = 30 * 60000, WAIT = 15 * 60000, GONE = 150000;
let dirty = true, busy = false, lastSum = "", lastSent = 0, stops = [], byId = new Map(), marks = new WeakMap(), count = 0;
const liveDoc = () => doc(db, "supportLive", me.uid), viewDoc = () => doc(db, "supportLive", me.uid, "view", "now");
async function begin() {
  const s = { uid: me.uid, sid: Math.random().toString(36).slice(2, 12), from: Date.now(), did: [] };
  try { await setDoc(liveDoc(), { sid: s.sid, state: "on", page: here, at: serverTimestamp() }); } catch { return say("Sharing could not begin. Check your internet and try again."); }
  put(SHARE, s); boss = { at: 0, name: "" }; const sent = write("I share my JWT screen. Please help me.", { sharing: true }); if (box) close();
  if (document.documentElement.classList.contains("jwt-shelled")) { await sent; window.JWTLeaving = true; location.reload(); return; } join(s);
}
function join(s) {
  live = s; dirty = true; lastSum = ""; paintBar(); paintShare();
  const o = new MutationObserver(L => { if (L.some(m => !(m.target.closest?.("[data-nohelp]") || m.target.parentElement?.closest("[data-nohelp]")))) dirty = true; }); o.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  const d = () => { dirty = true; }; for (const e of ["scroll", "input", "change", "resize"]) addEventListener(e, d, { capture: true, passive: true });
  const t = setInterval(tick, 700), w = setTimeout(paintBar, 41000);
  const p = onSnapshot(query(collection(db, "supportLive", me.uid, "press"), where("sid", "==", s.sid)), q => q.docChanges().filter(c => c.type === "added").map(c => c.doc).sort((a, b) => a.data().n - b.data().n).forEach(async x => { deleteDoc(x.ref).catch(() => {}); if (Date.now() - live?.from >= 0) carry(x.data()); }), () => {});
  stops = [() => o.disconnect(), () => clearInterval(t), p, () => { for (const e of ["scroll", "input", "change", "resize"]) removeEventListener(e, d, { capture: true }); }];
}
async function end(why) {
  if (!live) return; const s = live; live = null; stops.forEach(f => f()); stops = []; put(SHARE, null); bar?.remove(); bar = null; paintShare();
  const min = Math.max(1, Math.round((Date.now() - s.from) / 60000)), did = get("jwt_did") || []; put("jwt_did", null);
  await Promise.allSettled([setDoc(liveDoc(), { sid: s.sid, state: "off", page: here, at: serverTimestamp() }), deleteDoc(viewDoc()), write((why === "alone" ? "Nobody joined, so sharing ended by itself." : "Screen help ended after " + min + (min === 1 ? " minute." : " minutes.")) + (did.length ? " Pressed for me: " + did.join(", ") + "." : ""), { sharing: false })]);
}
let phone;
function paintBar() {
  if (!live) return; if (!bar) { bar = own(document.createElement("div")); bar.className = "helpme-bar"; bar.setAttribute("role", "status"); bar.innerHTML = '<i></i><span></span><button type="button">Stop</button>'; bar.querySelector("button").onclick = () => end("me"); document.body.append(bar); }
  bar.querySelector("span").textContent = boss.at ? boss.name + " sees this page" : "Waiting for the Super Admin"; bar.classList.toggle("on", !!boss.at);
  /* nobody answers: then a telephone call is quicker, when the Super Admin has written the number */
  const long = !boss.at && Date.now() - live.from > 40000, a = bar.querySelector("a"); if (!long) a?.remove(); else if (!a && phone !== null) { if (phone === undefined) { phone = null; getDoc(doc(db, "settings", "offices")).then(s => { phone = String(s.data()?.contact?.phone || "").replace(/[^\d+]/g, "") || null; if (phone) paintBar(); }).catch(() => {}); } else { const e = document.createElement("a"); e.href = "tel:" + phone; e.textContent = L_("Call", "Piga simu"); bar.querySelector("button").before(e); } }
}
async function tick() {
  if (!live) return; const now = Date.now();
  if (now - live.from > LONG) return end("time"); if (!boss.at && now - live.from > WAIT) return end("alone"); if (boss.at && now - boss.at > GONE) return end("gone");
  if (!boss.at || busy || document.hidden || window.JWTResting || !navigator.onLine || now - lastSent < 1100 || !dirty && now - lastSent < 25000) return;
  busy = true; dirty = false;
  try { const v = picture(), sum = JSON.stringify(v); if (sum !== lastSum || now - lastSent > 25000) { lastSum = sum; lastSent = now; const z = await pack(sum); if (z.length < 900000) await setDoc(viewDoc(), { sid: live?.sid || "", z, at: serverTimestamp() }); } } catch (e) { console.warn("JWT help:", e); }
  busy = false;
}
async function pack(t) {
  if (!("CompressionStream" in window)) return "0" + t; const b = new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return "1" + btoa(s);
}

/* the page as plain words and shapes: no scripts, no passwords, nothing that is hidden */
const DROP = /^(SCRIPT|NOSCRIPT|TEMPLATE|OBJECT|EMBED|AUDIO|LINK|META|TITLE|BASE|SOURCE|TRACK)$/, BOX = /^(IFRAME|VIDEO|CANVAS)$/, VOID = /^(area|br|col|hr|img|input|wbr)$/;
const urls = t => t.replace(/url\((["']?)(?!data:|blob:|#|https?:)([^"')]+)\1\)/gi, (x, q, u) => { try { return "url(" + q + new URL(u, document.baseURI).href + q + ")"; } catch { return x; } });
function picture() {
  byId = new Map(); const scr = []; let pics = 0;
  const id = e => { let n = marks.get(e); if (!n) marks.set(e, n = ++count); byId.set(n, e); return n; };
  const attrs = e => { let o = ""; for (const a of e.attributes) { const n = a.name.toLowerCase(), v = a.value; if (/^on|^(srcdoc|nonce|autofocus|value|checked|selected|action|formaction|target|ping|srcset|data-h)$/.test(n) || /^(href|src|xlink:href)$/.test(n) && /^\s*(javascript|vbscript|blob):/i.test(v) || v.length > 60000) continue; if (/^(href|src|xlink:href)$/.test(n) && v && !/^(#|data:)/.test(v)) { try { o += " " + a.name + '="' + esc(new URL(v, document.baseURI).href) + '"'; } catch {} continue; } if (n === "style") { o += ' style="' + esc(urls(v)) + '"'; continue; } o += " " + a.name + '="' + esc(v) + '"'; } return o; };
  const walk = e => {
    if (e.nodeType === 3) return esc(e.data); if (e.nodeType !== 1 || DROP.test(e.tagName) || e.hasAttribute("data-nohelp")) return "";
    const t = e.localName; if (t === "style") return "<style>" + urls(e.textContent).replace(/<\/style/gi, "") + "</style>";
    const svg = e.namespaceURI.endsWith("svg"); if (!svg && t !== "body" && !e.getClientRects().length && getComputedStyle(e).display !== "contents") return "";
    let a = attrs(e) + ' data-h="' + id(e) + '"';
    if (BOX.test(e.tagName)) { const r = e.getBoundingClientRect(); let src = ""; if (t === "canvas" && pics < 4 && r.width > 20) try { src = e.toDataURL("image/webp", .45); pics++; if (src.length > 70000 || src.length < 40) src = ""; } catch {} const st = ` style="${esc(e.getAttribute("style") || "")};width:${r.width | 0}px;height:${r.height | 0}px"`; a = a.replace(/ (style|src|width|height)="[^"]*"/g, "") + st; return src ? `<img${a} src="${src}">` : `<div${a} data-gap="${t}"></div>`; }
    if (e.scrollTop || e.scrollLeft) scr.push([marks.get(e), e.scrollTop | 0, e.scrollLeft | 0]);
    if (t === "input") { const secret = e.type === "password" || /password|one-time|cc-/.test(e.autocomplete); if (e.type !== "file") a += ' value="' + (secret ? "•".repeat(Math.min(8, e.value.length)) : esc(e.value)) + '"'; if (e.checked) a += " checked"; return "<input" + a + ">"; }
    if (t === "textarea") return "<textarea" + a + ">" + esc(e.value) + "</textarea>"; if (t === "select") return "<select" + a + "><option>" + esc(e.selectedOptions[0]?.textContent || "") + "</option></select>";
    if (t === "dialog" && e.matches(":modal")) a += " data-modal"; if (VOID.test(t)) return "<" + t + a + ">";
    let k = ""; for (const c of e.childNodes) k += walk(c); return "<" + t + a + ">" + k + "</" + t + ">";
  };
  const H = document.documentElement, head = [...document.querySelectorAll('link[rel~="stylesheet"],head style')].filter(x => !x.closest("[data-nohelp]") && x !== css).map(x => x.localName === "link" ? `<link rel="stylesheet" href="${esc(x.href)}"${x.media ? ` media="${esc(x.media)}"` : ""}>` : "<style>" + urls(x.textContent).replace(/<\/style/gi, "") + "</style>").join("");
  return { page: here + location.hash, url: location.href.split("#")[0], title: document.title, w: innerWidth, h: innerHeight, x: scrollX | 0, y: scrollY | 0, root: attrs(H), head, body: walk(document.body), scr };
}

/* what the Super Admin asks this page to do */
const NEVER = '#signOut,#jwtSignOut,[data-do="out"],[data-do="lock"],#appLock,[data-nohelp],input[type="password"],input[type="file"]';
export const nameOf = e => (e.getAttribute("aria-label") || e.innerText || e.title || e.value || "a button").trim().split("\n")[0].slice(0, 40);
function ring(e, text, press) {
  document.querySelector(".help-ring")?.remove(); const r = e.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 90) e.scrollIntoView({ block: "center", behavior: "instant" });
  const g = own(document.createElement("div")); g.className = "help-ring" + (press ? " press" : ""); g.innerHTML = "<span></span>"; g.firstChild.textContent = text; document.body.append(g); const end = Date.now() + (press ? 900 : 9000);
  const put = () => { if (!g.isConnected) return; const q = e.getBoundingClientRect(); if (Date.now() > end || !e.isConnected || !q.width) return g.remove(); g.style.cssText = `left:${q.left - 7}px;top:${q.top - 7}px;width:${q.width + 14}px;height:${q.height + 14}px`; g.classList.toggle("low", q.top < 64); requestAnimationFrame(put); }; put(); if (!press) addEventListener("pointerdown", () => g.remove(), { once: true });
}
function carry(c) {
  if (!live || c.sid !== live.sid) return; const e = byId.get(c.h); boss.at = Date.now();
  if (c.kind === "scroll") { const t = e && e !== document.body && e.scrollHeight > e.clientHeight + 4 ? e : null; (t || window).scrollBy({ top: Number(c.y) || 0, behavior: "smooth" }); return; }
  if (c.kind === "back") { note("Back"); history.back(); return; }
  if (c.kind === "go") { if (!/^(music-director\/)?[a-z0-9-]+\.html$/i.test(c.to) || /^(login|register|app-signin|projector-login|support)\.html$/.test(c.to)) return; note("opened " + c.to.split("/").pop().replace(".html", "").replace(/-/g, " ")); location.href = root + c.to; return; }
  if (!e?.isConnected) { dirty = true; return; }
  if (c.kind === "point") return ring(e, "Press here");
  if (c.kind === "press") { if (e.closest(NEVER)) return ring(e, "Only you can press this"); ring(e, boss.name + " presses this", true); note(nameOf(e)); setTimeout(() => { if (!live || !e.isConnected) return; /^(input|textarea|select)$/.test(e.localName) && !/^(button|submit|checkbox|radio|reset)$/.test(e.type) ? e.focus() : e.click(); dirty = true; }, 550); }
}
const note = t => { const L = get("jwt_did") || []; if (L.at(-1) !== t) L.push(t); put("jwt_did", L.slice(-12)); };
