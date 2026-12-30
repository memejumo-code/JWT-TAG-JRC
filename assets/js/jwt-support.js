/* The Super Admin's side: all chats, and helping on a member's JWT page after the member agreed. */
import { auth, db, myProfile } from "../../firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { collection, doc, getDoc, setDoc, addDoc, deleteDoc, getDocs, onSnapshot, query, orderBy, limit, limitToLast, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { send, bySim, bubbles, when, ticks, mark } from "./jwt-help.js";
const $ = i => document.getElementById(i), root = new URL("../../", import.meta.url).href, esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ini = n => String(n || "J").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
let me = null, chats = [], people = [], who = "", stopMsgs = null, stopLive = null, live = null, want = "";
$("signOut").onclick = async () => { await signOut(auth); location.replace("login.html"); };
onAuthStateChanged(auth, async u => {
  if (!u) return location.replace("login.html");
  try {
    const s = await myProfile(u), p = s.exists() ? s.data() : {}; if (p.status !== "active" || p.role !== "super_admin") return location.replace((window.JWTMenu?.().lead ? "index.html" : "member-dashboard.html") + "#contact");
    me = { uid: u.uid, name: p.displayName || u.email }; document.body.classList.remove("jwt-auth-pending");
    onSnapshot(query(collection(db, "supportChats"), orderBy("lastAt", "desc"), limit(100)), q => { chats = q.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })); list(); drawn(); if (who) { const c = chats.find(x => x.id === who); if (c?.newForAdmin && !document.hidden) seen(); head(); } }, () => { $("chats").innerHTML = '<li class="s-none">The chats could not be loaded. Check your internet.</li>'; });
    getDocs(collection(db, "users")).then(q => { people = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.status === "active" && x.id !== me.uid); list(); head(); }).catch(() => {});
    const go = () => { const h = location.hash.slice(1); if (/^[\w-]{6,}$/.test(h)) open(h); else shut(); }; addEventListener("hashchange", go); go();
  } catch (e) { (await import("./jwt-access.js")).accessFailed(e); }
});
/* my phone, WhatsApp and email, for the members. Only what is written here is shown, and an empty box takes it away */
$("reach").onclick = async () => { const now = (await getDoc(doc(db, "settings", "offices")).catch(() => null))?.data()?.contact || {}, d = document.createElement("dialog"); d.className = "s-reach"; d.innerHTML = `<form method="dialog"><h2>My contact for members</h2><p>Every active member can see what you write here. Leave a box empty and it is not shown.</p><label>Phone for calls<input name="phone" type="tel" maxlength="20" placeholder="0712 345 678" value="${esc(now.phone)}"></label><label>WhatsApp number<input name="wa" type="tel" maxlength="20" placeholder="0712 345 678" value="${esc(now.wa)}"></label><label>Email<input name="email" type="email" maxlength="80" value="${esc(now.email)}"></label><p role="status"></p><div><button type="button" data-no>Cancel</button><button type="submit" class="yes">Save</button></div></form>`; document.body.append(d); const f = d.querySelector("form"); d.addEventListener("close", () => d.remove()); d.querySelector("[data-no]").onclick = () => d.close();
  f.onsubmit = async e => { e.preventDefault(); const v = n => f.elements[n].value.trim(), say = d.querySelector("[role=status]"); if ([v("phone"), v("wa")].some(x => x && x.replace(/\D/g, "").length < 9)) { say.textContent = "This number is too short."; return; } try { await setDoc(doc(db, "settings", "offices"), { contact: { phone: v("phone"), wa: v("wa"), email: v("email"), at: Date.now() } }, { merge: true }); d.close(); note("Saved."); } catch { say.textContent = "It was not saved. Check your internet and try again."; } }; d.showModal(); };
const seen = () => { mark(who, "read", chats.find(x => x.id === who)); setDoc(doc(db, "supportChats", who), { newForAdmin: false }, { merge: true }).catch(() => {}); };
document.addEventListener("visibilitychange", () => { if (!document.hidden && chats.find(x => x.id === who)?.newForAdmin) seen(); });
const nameOf = id => chats.find(x => x.id === id)?.name || people.find(x => x.id === id)?.displayName || people.find(x => x.id === id)?.email || "Member";
function list() {
  const q = $("find").value.trim().toLowerCase(), has = new Set(chats.map(c => c.id)), ok = n => !q || String(n).toLowerCase().includes(q);
  const row = (id, n, t, w, hot, share) => `<li><a href="#${esc(id)}" class="${id === who ? "on " : ""}${hot ? "hot" : ""}"><span class="s-face">${esc(ini(n))}</span><span class="s-row"><b>${esc(n)}</b><small>${share ? "<em>Shares the screen</em> " : ""}${esc(t)}</small></span><time>${w}</time></a></li>`;
  /* a chat is read and answered in Messages, the one page for that. Here it opens only when somebody shares the screen */
  $("chats").innerHTML = chats.filter(c => ok(c.name)).map(c => row(c.id, c.name, (c.lastBy === me.uid ? "You: " : "") + (c.lastText || ""), when(c.lastAt), c.newForAdmin, c.sharing)).join("") || (q ? "" : '<li class="s-none">Nobody has written yet. Members find Contact Super Admin at the top of their pages and in the menu.</li>');
  const L = people.filter(p => !has.has(p.id) && ok(p.displayName || p.email)); $("others").innerHTML = L.slice(0, q ? 30 : 200).map(p => row(p.id, p.displayName || p.email, String(p.role || "member").replace(/_/g, " "), "", 0, 0)).join(""); $("othersBox").hidden = !L.length; if (q) $("othersBox").open = true;
  const n = chats.filter(c => c.newForAdmin).length; document.title = (n ? "(" + n + ") " : "") + "JWT | Support";
}
$("find").oninput = list; document.querySelector(".s-side").addEventListener("click", e => { const a = e.target.closest("a[href^='#']"), id = a && decodeURIComponent(a.getAttribute("href").slice(1)); if (!id || chats.find(c => c.id === id)?.sharing) return; e.preventDefault(); location.href = "messages.html#c=" + id; });
/* the ring also reaches a computer or phone where JWT is behind another window, when the browser may show it */
if ("Notification" in window && Notification.permission === "default" && !window.JWTAndroid) { const b = document.createElement("button"); b.type = "button"; b.id = "ringOut"; b.textContent = "Ring also when JWT is behind another window"; b.onclick = async () => { const r = await Notification.requestPermission(); b.textContent = r === "granted" ? "Allowed. It rings now, as long as JWT is open." : "Not allowed. You can change it in the settings of the browser."; setTimeout(() => b.remove(), 6000); }; $("find").before(b); }
function head() { if (!who) return; const c = chats.find(x => x.id === who), p = people.find(x => x.id === who); $("cName").textContent = nameOf(who); $("cRole").textContent = p ? [String(p.role || "member").replace(/_/g, " "), ...(p.memberTypes || [])].join(", ").replace(/_/g, " ") : ""; paintLive(c); }
/* Help now was pressed on the ringing card: the screen opens by itself */
const joins = id => { try { if (JSON.parse(localStorage.getItem("jwt_join") || "null") !== id) return false; localStorage.removeItem("jwt_join"); return true; } catch { return false; } };
addEventListener("jwt:join", () => setTimeout(() => { if (who && joins(who)) { want = who; if (on()) { want = ""; enter(); } } }, 60));
/* Sent, Delivered, Read: the same on both sides (jwt-help.js) */
let use = null, stopUse = null, drawn = () => {};
function open(id) {
  if (id === who) return; leave(); who = id; window.JWTChatOpen = id; document.body.classList.add("in-chat"); $("chat").hidden = false; $("empty").hidden = true; $("msgs").innerHTML = ""; stopMsgs?.(); stopLive?.(); live = null; head(); list();
  if (chats.find(x => x.id === id)?.newForAdmin) seen();
  if (joins(id)) want = id;
  stopMsgs = onSnapshot(query(collection(db, "supportChats", id, "messages"), orderBy("at"), limitToLast(100)), q => { drawn = () => { $("msgs").innerHTML = bubbles(q.docs, me.uid, ticks(chats.find(x => x.id === id), q.docs, me.uid, true, use)) || '<li class="help-note">No messages yet.</li>'; $("msgs").scrollTop = 1e6; }; drawn(); }, () => {});
  stopUse?.(); use = null; stopUse = onSnapshot(doc(db, "appUse", id), s => { use = s.data() || null; drawn(); }, () => {});
  stopLive = onSnapshot(doc(db, "supportLive", id), s => { const was = live?.state; live = s.exists() ? s.data() : null; paintLive(); if (live?.state === "on" && want === id) { want = ""; enter(); } if (live?.state !== "on" && was === "on" && !$("view").hidden) { leave(); note("The member stopped sharing."); } }, () => {});
}
function shut() { leave(); who = ""; window.JWTChatOpen = ""; stopMsgs?.(); stopLive?.(); stopMsgs = stopLive = null; $("chat").hidden = true; $("empty").hidden = false; document.body.classList.remove("in-chat"); if (me) list(); }
if (new URLSearchParams(location.search).get("contact")) setTimeout(() => $("reach").click(), 300);
$("cBack").onclick = () => { location.hash = ""; };
const note = t => { $("cSay").textContent = t; clearTimeout(note.t); note.t = setTimeout(() => $("cSay").textContent = "", 7000); };
$("form").onsubmit = e => { e.preventDefault(); const t = $("text").value.trim(); if (!t || !who) return; $("text").value = ""; if (bySim(who, t)) return; const c = chats.find(x => x.id === who); send(who, nameOf(who), t, me.uid, me.name, true, c ? {} : { newForAdmin: false, sharing: false }).catch(() => note("The message was not sent. Try again.")); };
$("text").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); $("form").requestSubmit(); } };
/* a session that was left open long ago is not offered as live */
const on = () => live?.state === "on" && (!live.at || Date.now() - live.at.toMillis() < 32 * 60000);
function paintLive() { const b = $("see"); b.classList.toggle("ready", on()); b.querySelector("span").textContent = on() ? "Help on the screen" : want === who ? "Waiting for the answer" : "Ask to see the screen"; }
$("see").onclick = () => { if (on()) return enter(); want = who; setDoc(doc(db, "supportLive", who, "boss", "now"), { ask: true, name: me.name.slice(0, 80), sid: Math.random().toString(36).slice(2, 12), at: serverTimestamp() }).then(() => note("Asked. The member must open JWT and press Allow."), () => note("It could not be asked. Check your internet.")); paintLive(); setTimeout(() => { if (want) { want = ""; paintLive(); } }, 90000); };

/* ---------- the member's page ---------- */
const F = $("frame"), D = () => F.contentDocument; let ping = 0, stopView = null, V = null, headWas = "", mode = "point", n = Date.now(), got = 0;
function enter() {
  if (!$("view").hidden || !who) return; $("view").hidden = false; document.documentElement.classList.add("no-scroll"); dispatchEvent(new CustomEvent("jwt:called", { detail: live?.sid })); V = null; headWas = ""; got = 0; $("vName").textContent = nameOf(who); $("vSay").textContent = "Opening the member's page"; setMode("point");
  const here = () => setDoc(doc(db, "supportLive", who, "boss", "now"), { ask: false, name: me.name.slice(0, 80), sid: live.sid, at: serverTimestamp() }).catch(() => {}); here(); ping = setInterval(() => { here(); if (got && Date.now() - got > 40000) $("vSay").textContent = "The member's device is quiet. The internet may be weak, or JWT is not on the screen."; }, 20000);
  stopView = onSnapshot(doc(db, "supportLive", who, "view", "now"), async s => { const v = s.data(); if (!v || v.sid !== live?.sid) return; try { show(JSON.parse(await unpack(v.z))); got = Date.now(); } catch (e) { console.warn(e); } }, () => {});
}
function leave() { if ($("view").hidden) return; $("view").hidden = true; document.documentElement.classList.remove("no-scroll"); clearInterval(ping); stopView?.(); stopView = null; }
$("vClose").onclick = leave;
async function unpack(z) { if (z[0] === "0") return z.slice(1); const b = Uint8Array.from(atob(z.slice(1)), c => c.charCodeAt(0)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); }
/* The frame may not run scripts (sandbox). What arrives is cleaned here once more, because it comes from another device. */
function clean(html) { const d = new DOMParser().parseFromString(html, "text/html"); d.querySelectorAll("script,iframe,object,embed,base,meta,form[action]").forEach(e => e.tagName === "FORM" ? e.removeAttribute("action") : e.remove()); d.querySelectorAll("*").forEach(e => [...e.attributes].forEach(a => { if (/^on/i.test(a.name) || /^(href|src|xlink:href)$/i.test(a.name) && /^\s*(javascript|vbscript):/i.test(a.value)) e.removeAttribute(a.name); })); return d; }
function show(v) {
  V = v; const d = D(), h = v.head + '<style>*{cursor:inherit!important;scroll-behavior:auto!important;animation-duration:.01s!important;transition:none!important}dialog[data-modal]{position:fixed!important;inset:0!important;margin:auto!important;z-index:2147483000!important}[data-gap]{background:#0006;outline:1px solid #fff3}</style>';
  if (h !== headWas) { headWas = h; d.head.replaceChildren(...clean("<html><head>" + h + "</head></html>").head.childNodes); }
  const r = clean("<html " + v.root + "><body></body></html>").documentElement; for (const a of [...d.documentElement.attributes]) d.documentElement.removeAttribute(a.name); for (const a of r.attributes) d.documentElement.setAttribute(a.name, a.value);
  d.body.replaceWith(d.importNode(clean(v.body).body, true)); size(); F.contentWindow.scrollTo(v.x, v.y); (v.scr || []).forEach(([i, t, l]) => { const e = d.querySelector(`[data-h="${Number(i)}"]`); if (e) { e.scrollTop = t; e.scrollLeft = l; } });
  setTimeout(() => F.contentWindow?.scrollTo(v.x, v.y), 250); $("vSay").textContent = v.title || v.page;
}
function size() { if (!V) return; const S = $("stage"), k = Math.min(S.clientWidth / V.w, S.clientHeight / V.h, 1.6); F.style.cssText = `width:${V.w}px;height:${V.h}px;transform:scale(${k})`; const b = $("shell"); b.style.width = V.w * k + "px"; b.style.height = V.h * k + "px"; b.dataset.k = k; }
addEventListener("resize", size);
const tell = o => { if (!on()) return note("The member does not share the screen now."); return addDoc(collection(db, "supportLive", who, "press"), { sid: live.sid, h: 0, y: 0, to: "", ...o, n: ++n, at: serverTimestamp() }).catch(() => { $("vSay").textContent = "That did not reach the member. Try again."; }); };
const hit = e => { const b = $("glass").getBoundingClientRect(), k = Number($("shell").dataset.k) || 1; return D().elementFromPoint((e.clientX - b.left) / k, (e.clientY - b.top) / k)?.closest("[data-h]"); };
const act = e => e?.closest("a,button,summary,label,input,select,textarea,[role=button],[data-h][tabindex]") || e, num = e => Number(e?.dataset.h || 0);
let lit = null; const light = e => { if (lit === e) return; lit?.style.removeProperty("outline"); lit = e; e?.style.setProperty("outline", "3px solid #ff5a47", "important"); };
$("glass").onpointermove = e => { if (e.pointerType === "mouse") light(act(hit(e))); };
$("glass").onclick = e => { const x = act(hit(e)); if (!x) return; light(x); setTimeout(() => light(null), 700); const t = (x.getAttribute("aria-label") || x.innerText || "this").trim().split("\n")[0].slice(0, 40); tell({ kind: mode, h: num(x) }); $("vSay").textContent = (mode === "press" ? "Pressed: " : "Pointed at: ") + t; };
let dy = 0, tm = 0; $("glass").addEventListener("wheel", e => { e.preventDefault(); dy += e.deltaY / (Number($("shell").dataset.k) || 1); const x = hit(e); clearTimeout(tm); tm = setTimeout(() => { roll(dy, x); dy = 0; }, 220); }, { passive: false });
function roll(y, x) { let e = x; while (e && e !== D().body && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(F.contentWindow.getComputedStyle(e).overflowY))) e = e.parentElement; tell({ kind: "scroll", h: e && e !== D().body ? num(e) : 0, y: Math.round(y) }); }
const mid = () => { const b = $("glass").getBoundingClientRect(); return hit({ clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 }); };
$("vUp").onclick = () => roll(-(V?.h || 600) * .6, mid()); $("vDown").onclick = () => roll((V?.h || 600) * .6, mid()); $("vBack").onclick = () => tell({ kind: "back" });
$("vGo").onchange = e => { if (e.target.value) tell({ kind: "go", to: e.target.value }); e.target.value = ""; };
function setMode(m) { mode = m; for (const b of document.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", String(b.dataset.mode === m)); }
document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => setMode(b.dataset.mode));
addEventListener("pagehide", leave);
