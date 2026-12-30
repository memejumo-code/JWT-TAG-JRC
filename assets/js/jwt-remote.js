/* Phone control, the side of the phone. It shows what is on the screen in church and sends each press to the Projector desk through the database.
   The computer decides. A press says which slide the phone was looking at, so two people never move twice by mistake. */
import { db, onMember } from "../../firebase-config.js";
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = i => document.getElementById(i), T = (e, s) => window.JWTLang?.now === "sw" ? s : e;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), ico = n => `<svg class="ico" aria-hidden="true"><use href="../assets/icons/jwt-icons.svg#${n}"/></svg>`;
const KEY = "jwt_phone_desk", get = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } }, put = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} };
const ALIVE = 150000;
let me = null, desks = [], id = "", S = null, stopDesk = null, ahead = -Infinity, waits = new Map(), guess = null, joined = false, helloTimer = 0, sheet = "";
/* the words of the fixed buttons, in Kiswahili where the phone is in Kiswahili */
if (window.JWTLang?.now === "sw") { const W = { ".rc-top b": "Kuongoza kwa simu", "#wait h1": "Kuongoza kwa simu", "#wait p": "Inafunguka…", "#pick h1": "Kuongoza kwa simu", "#change": "Badilisha", "#again": "Uliza tena", "#partsBtn": "Sehemu", "#orderBtn": "Mpangilio", "[data-do=song]": "Wimbo ujao", "#words": "Ficha maneno", "#black": "Nyeusi", ".stop span": "Simamisha", ".next": "Slaidi ijayo", "#shut": "Funga" }; for (const k in W) document.querySelector(k).textContent = W[k];
  ["Kwenye kompyuta fungua Projector desk.", "Bonyeza Phone, kisha Washa.", "Jina la kompyuta litatokea hapa lenyewe."].forEach((t, i) => { document.querySelectorAll("#none li")[i].textContent = t; }); }
const now = () => Date.now() + (Number.isFinite(ahead) ? ahead : 0), mill = t => t?.toMillis?.() || 0;
const say = (t, bad) => { $("say").textContent = t || ""; $("say").classList.toggle("bad", !!bad); };
const show = k => { for (const x of ["wait", "pick", "live"]) $(x).hidden = x !== k; document.body.dataset.on = k; };
const told = (h, p, more = "") => { $("wait").innerHTML = `<h1>${esc(h)}</h1><p>${esc(p)}</p>${more}`; show("wait"); };

/* ---------- which computer ---------- */
const fresh = d => Math.abs(now() - d.at) < ALIVE;
function pick(all) {
  const L = desks.filter(fresh); if (id) return;
  const mine = L.find(d => d.id === get()) ; if (mine && !all) return join(mine.id);
  $("desks").innerHTML = L.map(d => `<button type="button" data-id="${esc(d.id)}">${ico("screen")}<span><b>${esc(d.name)}</b><small>${esc(d.title ? T("On the screen: ", "Kwenye skrini: ") + d.title : T("Nothing on the screen", "Skrini haina kitu"))}, ${esc(d.by)}</small></span></button>`).join("");
  $("none").hidden = !!L.length; $("pickSay").textContent = L.length ? T("Choose the computer you want to control.", "Chagua kompyuta unayotaka kuongoza.") : T("No computer is ready yet.", "Hakuna kompyuta iliyo tayari bado."); show("pick");
}
function leave() { stopDesk?.(); stopDesk = null; clearTimeout(helloTimer); waits.clear(); id = ""; S = null; joined = false; guess = null; sheet = ""; }

/* ---------- one computer ---------- */
function join(x) {
  leave(); id = x; put(x); show("live"); paint(); say(T("Asking the computer…", "Naiuliza kompyuta…")); greet();
  stopDesk = onSnapshot(doc(db, "desks", x), d => {
    if (!d.exists()) { if (d.metadata?.fromCache) return; const n = $("deskName").textContent; leave(); put(""); pick(true); say(T(`Phone control was switched off on ${n}.`, `Kuongoza kwa simu kumezimwa kwenye ${n}.`)); return; }
    const v = d.data(), at = mill(v.at); if (at && !d.metadata?.fromCache) ahead = Math.max(ahead, at - Date.now());
    S = v.s || {}; $("deskName").textContent = v.name || "";
    const did = String(S.done || "").split(" ").filter(k => waits.has(k)), w = waits.get(did[did.length - 1]); if (w) { did.forEach(k => waits.delete(k)); if (w.hello) { joined = true; clearTimeout(helloTimer); say(""); } else say(S.said || ""); }
    if (S.said || ![...waits.values()].some(w => !w.hello)) guess = null;
    paint();
  }, () => { leave(); told(T("Not allowed", "Hairuhusiwi"), T("Phone control is for the leaders and the projector team.", "Kuongoza kwa simu ni kwa viongozi na timu ya projekta.")); });
}
async function greet() {
  clearTimeout(helloTimer); helloTimer = setTimeout(() => { if (!joined && id) { say(T("The computer does not answer. Is the Projector desk open there, with internet?", "Kompyuta haijibu. Je, Projector desk imefunguliwa pale, na ina intaneti?"), true); paint(); } }, 9000);
  await write({ do: "hello" }, true);
}
async function write(p, hi) {
  const r = { do: p.do, from: String(p.from ?? ""), item: String(p.item ?? ""), n: p.n ?? 0, t: Math.round(now()), by: me.uid, byName: me.name, at: serverTimestamp() }, ref = collection(db, "desks", id, "press"), w = { t: Date.now(), hello: !!hi };
  const D = doc(ref); waits.set(D.id, w);
  try { await setDoc(D, r); }
  catch (e) { waits.delete(D.id); guess = null; say(e?.code === "permission-denied" ? T("That press was not accepted. Try again.", "Mguso huo haukukubaliwa. Jaribu tena.") : T("It did not go out. Check the internet.", "Haikutoka. Angalia intaneti."), true); paint(); }
}
function press(p) {
  if (!navigator.onLine) return say(T("No internet on this phone. The computer goes on as normal.", "Simu haina intaneti. Kompyuta inaendelea kama kawaida."), true);
  if (!joined || !S) return; navigator.vibrate?.(15); say("");
  const at = guess ?? S.at ?? ""; write({ ...p, from: at });
  /* the next press may come before the answer, so the phone counts along inside one song */
  const [it, i] = [at.slice(0, at.lastIndexOf("#")), Number(at.slice(at.lastIndexOf("#") + 1))];
  if (at && p.do === "next" && i + 1 < S.n) guess = it + "#" + (i + 1); else if (at && p.do === "back" && i > 0) guess = it + "#" + (i - 1); else if (p.do === "slide") guess = it + "#" + p.n;
  paint();
}

/* ---------- the page ---------- */
const lines = (w, pic) => w?.length ? w.map(l => `<span>${esc(l)}</span>`).join("") : `<em>${pic ? T("A picture or a page", "Picha au ukurasa") : ""}</em>`;
function paint() {
  const on = joined && !!S, s = S || {}; document.body.classList.toggle("ready", on); document.body.classList.toggle("busy", [...waits.values()].some(w => !w.hello));
  const cover = s.black ? T("Black screen", "Skrini nyeusi") : s.logo ? T("The logo is on the screen", "Nembo iko kwenye skrini") : s.quiet ? T("Nothing is on the screen", "Skrini haina kitu") : "";
  $("card").className = "rcard" + (cover ? " off" : "") + (s.black ? " black" : "") + (s.clear ? " clear" : ""); $("now").innerHTML = `<header><b>${esc(s.title || "")}</b><i>${s.n ? (s.i + 1) + " / " + s.n : ""}</i></header>${s.sec ? `<small>${esc(s.sec)}</small>` : ""}<div class="w">${cover && !s.black ? `<em>${esc(cover)}</em>` : lines(s.words, s.pic)}</div>`; $("cover").hidden = !s.black && !s.clear; $("cover").textContent = s.black ? cover : T("The words are off", "Maneno yamezimwa");
  const x = s.next; $("after").innerHTML = `<small>${x ? T("Next", "Inayofuata") + (x.title ? ": " + esc(x.title) : x.sec ? ": " + esc(x.sec) : "") : s.at ? T("This is the last slide", "Hii ni slaidi ya mwisho") : T("Choose something on the computer, or open Order", "Chagua kitu kwenye kompyuta, au fungua Mpangilio")}</small><div class="w">${x ? lines(x.words, x.pic) : ""}</div>`;
  for (const b of document.querySelectorAll("#live [data-do]")) b.disabled = !on; $("black").setAttribute("aria-pressed", String(!!s.black)); $("words").setAttribute("aria-pressed", String(!!s.clear));
  for (const k of ["partsBtn", "orderBtn"]) $(k).setAttribute("aria-expanded", String(sheet === k)); $("partsBtn").disabled = !(on && s.parts?.length > 1); $("orderBtn").disabled = !(on && s.order?.length);
  $("again").hidden = on || !id || !$("say").classList.contains("bad");
  $("sheet").hidden = !sheet; if (sheet === "partsBtn") $("list").innerHTML = (s.parts || []).map((p, i) => `<button type="button" data-n="${i}"${i === s.i ? ' aria-current="true"' : ""}><i>${i + 1}</i>${esc(p || T("Slide", "Slaidi"))}</button>`).join(""); else if (sheet) $("list").innerHTML = (s.order || []).map(o => `<button type="button" data-item="${esc(o.id)}"${o.id === s.item ? ' aria-current="true"' : ""}>${esc(o.t)}</button>`).join("");
}
let stopAt = 0;
$("live").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || b.disabled) return; const k = b.dataset.do;
  if (b.id === "partsBtn" || b.id === "orderBtn") { sheet = sheet === b.id ? "" : b.id; paint(); $("list").querySelector("[aria-current]")?.scrollIntoView({ block: "center" }); return; }
  if (b.id === "again") { joined = false; say(T("Asking the computer…", "Naiuliza kompyuta…")); paint(); return greet(); }
  if (b.id === "shut") { sheet = ""; return paint(); }
  if (b.dataset.n != null) { sheet = ""; return press({ do: "slide", item: S.item, n: Number(b.dataset.n) }); }
  if (b.dataset.item) { sheet = ""; return press({ do: "item", item: b.dataset.item }); }
  if (k === "next" || k === "back") press({ do: k }); else if (k === "song") press({ do: "song", n: 1 }); else if (k === "black") press({ do: "black", n: S.black ? 0 : 1 }); else if (k === "words") press({ do: "words", n: S.clear ? 0 : 1 });
  else if (k === "stop") { if (Date.now() - stopAt < 4000) { stopAt = 0; b.classList.remove("ask"); b.lastElementChild.textContent = T("Stop", "Simamisha"); return press({ do: "stop" }); } stopAt = Date.now(); b.classList.add("ask"); b.lastElementChild.textContent = T("Press again", "Bonyeza tena"); setTimeout(() => { if (Date.now() - stopAt >= 3900) { b.classList.remove("ask"); b.lastElementChild.textContent = T("Stop", "Simamisha"); } }, 4000); }
});
$("desks").onclick = e => { const b = e.target.closest("[data-id]"); if (b) join(b.dataset.id); }; $("change").onclick = () => { leave(); put(""); say(""); pick(true); };
addEventListener("offline", () => say(T("No internet on this phone. The computer goes on as normal.", "Simu haina intaneti. Kompyuta inaendelea kama kawaida."), true)); addEventListener("online", () => { if (id) { joined = false; say(T("Asking the computer…", "Naiuliza kompyuta…")); paint(); greet(); } });
/* back from another app: ask again whether the computer is there */
document.addEventListener("visibilitychange", () => { if (!document.hidden && id) { joined = false; paint(); greet(); } });
setInterval(() => { if (!id && me && !$("pick").hidden) pick(true); const o = [...waits.values()].filter(w => !w.hello)[0]; if (o && Date.now() - o.t > 6000) { waits.clear(); guess = null; say(T("The computer does not answer. The slide may not have moved.", "Kompyuta haijibu. Huenda slaidi haikubadilika."), true); paint(); } }, 1500);
let lock = null; const wake = async () => { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request("screen"); } catch {} }; addEventListener("click", wake); document.addEventListener("visibilitychange", wake); wake();

onMember((user, prof) => {
  const p = prof?.exists?.() ? prof.data() : null;
  if (!user) return told(T("Sign in first", "Ingia kwanza"), T("Phone control needs your JWT account.", "Kuongoza kwa simu kunahitaji akaunti yako ya JWT."), `<a class="go" href="../login.html">${T("Sign in", "Ingia")}</a>`);
  if (p?.status !== "active") return told(T("Not ready", "Bado"), navigator.onLine ? T("This account is not active yet.", "Akaunti hii bado haijawashwa.") : T("Connect to the internet and open this page again.", "Unganisha intaneti kisha fungua ukurasa huu tena."));
  /* the clock of a phone is often wrong, so the time comes from the web server */
  fetch(location.pathname, { method: "HEAD", cache: "no-store" }).then(r => { const d = Date.parse(r.headers.get("date")); if (d) { ahead = Math.max(ahead, d - Date.now()); if (!id && !$("pick").hidden) pick(true); } }).catch(() => {});
  me = { uid: user.uid, name: String(p.displayName || user.displayName || user.email || "JWT").slice(0, 80) };
  onSnapshot(query(collection(db, "desks"), orderBy("at", "desc"), limit(20)), s => { desks = s.docs.map(d => { const v = d.data(); return { id: d.id, name: v.name || "", by: v.byName || "", title: v.s?.quiet ? "" : v.s?.title || "", at: mill(v.at) || Date.now() }; }); if (!id) pick($("pick").hidden ? false : true); },
    e => told(T("Not allowed", "Hairuhusiwi"), e?.code === "permission-denied" ? T("Phone control is for the leaders and the projector team.", "Kuongoza kwa simu ni kwa viongozi na timu ya projekta.") : T("Connect to the internet and open this page again.", "Unganisha intaneti kisha fungua ukurasa huu tena.")));
});
