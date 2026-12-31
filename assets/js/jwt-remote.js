/* Phone control, the side of the phone. It shows what is on the screen in church and sends each press to the Projector desk through the database.
   The computer decides. A press says which slide the phone was looking at, so two people never move twice by mistake. */
import { db, onMember } from "../../firebase-config.js";
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { able, call, MOST } from "./jwt-link.js";

const $ = i => document.getElementById(i), T = (e, s) => window.JWTLang?.now === "sw" ? s : e;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), ico = n => `<svg class="ico" aria-hidden="true"><use href="../assets/icons/jwt-icons.svg#${n}"/></svg>`;
const KEY = "jwt_phone_desk", get = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } }, put = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} };
const ALIVE = 150000;
let me = null, desks = [], id = "", S = null, stopDesk = null, ahead = -Infinity, waits = new Map(), guess = null, joined = false, helloTimer = 0, sheet = "";
/* line: the direct line to the computer. kind: songs, Bible or files. want: what was asked last */
let line = null, dial = 0, tryAt = 0, noLine = 0, kind = "s", want = "", texts = { s: "", b: "" }, sending = null, seekTimer = 0, fileSay = "";
/* the words of the fixed buttons, in Kiswahili where the phone is in Kiswahili */
if (window.JWTLang?.now === "sw") { const W = { ".rc-top b": "Kuongoza kwa simu", "#wait h1": "Kuongoza kwa simu", "#wait p": "Inafunguka…", "#pick h1": "Kuongoza kwa simu", "#change": "Badilisha", "#again": "Uliza tena", "#partsBtn": "Sehemu", "#orderBtn": "Mpangilio", "[data-do=song]": "Wimbo ujao", "#chooseBtn": "Chagua", ".rc-tabs [data-k=s]": "Nyimbo", ".rc-tabs [data-k=b]": "Biblia", ".rc-tabs [data-k=d]": "Faili", "#words": "Ficha maneno", "#black": "Nyeusi", ".stop span": "Simamisha", ".next": "Slaidi ijayo", "#shut": "Funga" }; for (const k in W) document.querySelector(k).textContent = W[k];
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
function leave() { const l = line; line = null; clearTimeout(dial); l?.close(); noLine = 0; want = ""; stopDesk?.(); stopDesk = null; clearTimeout(helloTimer); waits.clear(); id = ""; S = null; joined = false; guess = null; sheet = ""; }

/* ---------- one computer ---------- */
function join(x) {
  leave(); id = x; put(x); show("live"); paint(); say(T("Asking the computer…", "Naiuliza kompyuta…")); greet();
  stopDesk = onSnapshot(doc(db, "desks", x), d => {
    if (!d.exists()) { if (d.metadata?.fromCache) return; const n = $("deskName").textContent; leave(); put(""); pick(true); say(T(`Phone control was switched off on ${n}.`, `Kuongoza kwa simu kumezimwa kwenye ${n}.`)); return; }
    const v = d.data(), at = mill(v.at); if (at && !d.metadata?.fromCache) ahead = Math.max(ahead, at - Date.now());
    if (!line?.open) heard(v.s, v.name); else paint();
    return;
  }, () => { if (line?.open) return; leave(); told(T("Not allowed", "Hairuhusiwi"), T("Phone control is for the leaders and the projector team.", "Kuongoza kwa simu ni kwa viongozi na timu ya projekta.")); });
}
/* what the computer says, from the database or from the direct line */
function heard(s, name) {
  S = s || {}; $("deskName").textContent = name || "";
  const did = String(S.done || "").split(" ").filter(k => waits.has(k)), w = waits.get(did[did.length - 1]); if (w) { did.forEach(k => waits.delete(k)); if (w.hello) { joined = true; clearTimeout(helloTimer); say(""); connect(); } else if (!w.find) say(S.said || ""); }
  if (S.said || ![...waits.values()].some(w => !w.hello)) guess = null;
  paint();
}
/* ---------- the direct line ---------- */
async function connect() {
  if (!able || line || !id || !joined || !(S?.v >= 2) || !navigator.onLine || Date.now() - tryAt < 4000 || noLine > 2) return; tryAt = Date.now(); const x = id;
  try { line = await call(db, x, me, { up: l => { if (id !== x) return l.close(); line = l; noLine = 0; joined = true; clearTimeout(helloTimer); say(T("Connected directly. It goes on without internet.", "Imeunganishwa moja kwa moja. Inaendelea bila intaneti.")); paint(); }, word: word, gone: () => { const had = line?.open !== undefined && noLine === 0 && $("way").dataset.on === "1"; line = null; noLine++; sending?.no(Error("gone")); if (id !== x) return; paint(); if (had) { joined = false; noLine = 0; say(T("The direct line was cut. Looking for the computer again…", "Muunganisho umekatika. Inatafuta kompyuta tena…"), true); greet(); } clearTimeout(dial); dial = setTimeout(connect, 5000); } }); } catch { line = null; }
}
function word(m) {
  if (m.s) return heard(m.s, m.name);
  if (m.f && sending?.id === m.f) { if (m.got) { $("seekSay").textContent = T("It has arrived. The computer is opening it…", "Imefika. Kompyuta inaifungua…"); $("fileBar").removeAttribute("value"); } else if (m.ok) sending.ok(m.ok); else if (m.bad) sending.no(Error(m.bad)); }
}
async function sendFile(f) {
  if (!f || sending) return; const tell = t => { fileSay = t; $("seekSay").textContent = t; }; if (f.size > MOST) return tell(T("This file is too large. 200 MB is the most.", "Faili hii ni kubwa mno. Mwisho ni MB 200.")); if (!f.size) return tell(T("This file is empty, or it is still in the cloud. Open it once on the phone first.", "Faili hii ni tupu, au bado iko mtandaoni. Ifungue kwanza kwenye simu."));
  if (!line?.open) return tell(T("Files need the direct line. Put the phone and the computer on the same Wi-Fi or hotspot, with internet for a moment.", "Faili zinahitaji muunganisho wa moja kwa moja. Weka simu na kompyuta kwenye Wi-Fi au hotspot moja, ikiwa na intaneti kwa muda mfupi."));
  const fid = Math.random().toString(36).slice(2, 12), bar = $("fileBar"); let mark = null; const end = new Promise((ok, no) => { mark = { id: fid, ok, no }; }); end.catch(() => {}); sending = mark; bar.hidden = false; bar.value = 0; paint();
  try { await line.send(f, fid, p => { bar.value = p; tell(T("Sending ", "Inatuma ") + f.name + " " + Math.round(p * 100) + "%"); }); const slow = setTimeout(() => mark.no(Error("late")), 180000); const t = await end.finally(() => clearTimeout(slow)); tell(T("On the screen: ", "Kwenye skrini: ") + t); fileSay = ""; sheet = ""; say(T("On the screen: ", "Kwenye skrini: ") + t); }
  catch (e) { tell(e.message === "gone" ? T("The line was cut before the file arrived. Send it again.", "Muunganisho umekatika kabla faili haijafika. Itume tena.") : e.message === "late" ? T("The computer does not answer. Look there.", "Kompyuta haijibu. Angalia pale.") : e.message); }
  sending = null; bar.hidden = true; $("fileIn").value = ""; paint();
}
/* ---------- choosing something that is on the computer ---------- */
function seek(now) { clearTimeout(seekTimer); seekTimer = setTimeout(() => { if (!joined || sheet !== "chooseBtn") return; const q = kind === "d" ? "" : $("seek").value.trim().slice(0, 60); want = kind + "|" + q; if (S?.found?.q === want && kind !== "d") return paint(); write({ do: "find", item: want }); paint(); }, now ? 0 : 350); }
async function greet() {
  clearTimeout(helloTimer); helloTimer = setTimeout(() => { if (!joined && id) { say(T("The computer does not answer. Is the Projector desk open there, with internet?", "Kompyuta haijibu. Je, Projector desk imefunguliwa pale, na ina intaneti?"), true); paint(); } }, 9000);
  await write({ do: "hello" }, true);
}
async function write(p, hi) {
  const r = { do: p.do, from: String(p.from ?? ""), item: String(p.item ?? ""), n: p.n ?? 0, t: Math.round(now()), by: me.uid, byName: me.name, at: serverTimestamp() }, ref = collection(db, "desks", id, "press"), w = { t: Date.now(), hello: !!hi, find: p.do === "find" };
  const D = doc(ref); waits.set(D.id, w);
  if (line?.open) { const { at: _, by: __, byName: ___, ...q } = r; if (line.say({ p: q, id: D.id })) return; }
  try { await setDoc(D, r); }
  catch (e) { waits.delete(D.id); guess = null; say(e?.code === "permission-denied" ? T("That press was not accepted. Try again.", "Mguso huo haukukubaliwa. Jaribu tena.") : T("It did not go out. Check the internet.", "Haikutoka. Angalia intaneti."), true); paint(); }
}
function press(p) {
  if (!navigator.onLine && !line?.open) return say(T("No internet on this phone. The computer goes on as normal.", "Simu haina intaneti. Kompyuta inaendelea kama kawaida."), true);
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
  const x = s.next; $("after").innerHTML = `<small>${x ? T("Next", "Inayofuata") + (x.title ? ": " + esc(x.title) : x.sec ? ": " + esc(x.sec) : "") : s.at ? T("This is the last slide", "Hii ni slaidi ya mwisho") : T("Press Choose: a song, a verse or a file from this phone", "Bonyeza Chagua: wimbo, mstari au faili ya simu hii")}</small><div class="w">${x ? lines(x.words, x.pic) : ""}</div>`;
  for (const b of document.querySelectorAll("#live [data-do]")) b.disabled = !on; $("black").setAttribute("aria-pressed", String(!!s.black)); $("words").setAttribute("aria-pressed", String(!!s.clear));
  $("way").dataset.on = line?.open ? "1" : ""; $("way").textContent = !on ? "" : line?.open ? T("Direct, also without internet", "Moja kwa moja, hata bila intaneti") : T("Through the internet", "Kwa intaneti"); $("chooseBtn").disabled = !on; $("chooseBtn").setAttribute("aria-expanded", String(sheet === "chooseBtn")); $("choose").hidden = sheet !== "chooseBtn";
  if (on && !s.n && !s.order?.length && !(s.next)) document.querySelector(".next").disabled = document.querySelector("[data-do=song]").disabled = true;
  for (const k of ["partsBtn", "orderBtn"]) $(k).setAttribute("aria-expanded", String(sheet === k)); $("partsBtn").disabled = !(on && s.parts?.length > 1); $("orderBtn").disabled = !(on && s.order?.length);
  $("again").hidden = on || !id || !$("say").classList.contains("bad");
  $("sheet").hidden = !sheet; if (sheet === "chooseBtn") chooser(s, on); else if (sheet === "partsBtn") $("list").innerHTML = (s.parts || []).map((p, i) => `<button type="button" data-n="${i}"${i === s.i ? ' aria-current="true"' : ""}><i>${i + 1}</i>${esc(p || T("Slide", "Slaidi"))}</button>`).join(""); else if (sheet) $("list").innerHTML = (s.order || []).map(o => `<button type="button" data-item="${esc(o.id)}"${o.id === s.item ? ' aria-current="true"' : ""}>${esc(o.t)}</button>`).join("");
}
let drawn = "";
function chooser(s, on) {
  for (const b of document.querySelectorAll(".rc-tabs button")) b.setAttribute("aria-pressed", String(b.dataset.k === kind)); $("seek").hidden = kind === "d"; $("seek").placeholder = kind === "b" ? T("John 3:16, or words", "Yohana 3:16, au maneno") : T("Name, number or words of the song", "Jina, namba au maneno ya wimbo"); $("sendFile").hidden = kind !== "d"; $("sendFile").disabled = !!sending; $("sendFile").textContent = T("Choose a file on this phone", "Chagua faili kwenye simu hii");
  const old = on && !(s.v >= 2), F = s.found?.q === want ? s.found : null, k = JSON.stringify([F, old, kind, want]); if (!sending) $("seekSay").textContent = kind === "d" && fileSay ? fileSay : old ? T("The computer has an older JWT. Press Update now there.", "Kompyuta ina JWT ya zamani. Bonyeza Update now pale.") : kind === "d" ? (F?.L.length ? T("Opened on the computer before:", "Zilizofunguliwa kwenye kompyuta:") : line?.open ? T("A picture, a video, PDF, PowerPoint or Word.", "Picha, video, PDF, PowerPoint au Word.") : T("To send a file, put both on the same Wi-Fi or hotspot.", "Kutuma faili, weka vyote kwenye Wi-Fi au hotspot moja.")) : kind === "b" && !want.slice(2) ? "" : F ? F.say || "" : T("Looking on the computer…", "Inatafuta kwenye kompyuta…");
  if (k === drawn && $("list").dataset.c) return; drawn = k; $("list").dataset.c = 1; $("list").innerHTML = (F?.L || []).map(x => `<button type="button" data-open="${esc(x.id)}"><span><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ""}</span></button>`).join(""); $("list").scrollTop = 0;
}
let stopAt = 0;
$("live").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || b.disabled) return; const k = b.dataset.do;
  if (b.id === "chooseBtn") { sheet = "chooseBtn"; fileSay = ""; delete $("list").dataset.c; $("seek").value = texts[kind] || ""; say(""); paint(); return seek(1); }
  if (b.id === "sendFile") return $("fileIn").click();
  if (b.dataset.k) { fileSay = ""; kind = b.dataset.k; $("seek").value = texts[kind] || ""; want = kind + "|" + (kind === "d" ? "" : $("seek").value.trim()); paint(); return seek(1); }
  if (b.dataset.open) { sheet = ""; return press({ do: "open", item: b.dataset.open }); }
  if (b.id === "partsBtn" || b.id === "orderBtn") { delete $("list").dataset.c; sheet = sheet === b.id ? "" : b.id; paint(); $("list").querySelector("[aria-current]")?.scrollIntoView({ block: "center" }); return; }
  if (b.id === "again") { joined = false; say(T("Asking the computer…", "Naiuliza kompyuta…")); paint(); return greet(); }
  if (b.id === "shut") { sheet = ""; return paint(); }
  if (b.dataset.n != null) { sheet = ""; return press({ do: "slide", item: S.item, n: Number(b.dataset.n) }); }
  if (b.dataset.item) { sheet = ""; return press({ do: "item", item: b.dataset.item }); }
  if (k === "next" || k === "back") press({ do: k }); else if (k === "song") press({ do: "song", n: 1 }); else if (k === "black") press({ do: "black", n: S.black ? 0 : 1 }); else if (k === "words") press({ do: "words", n: S.clear ? 0 : 1 });
  else if (k === "stop") { if (Date.now() - stopAt < 4000) { stopAt = 0; b.classList.remove("ask"); b.lastElementChild.textContent = T("Stop", "Simamisha"); return press({ do: "stop" }); } stopAt = Date.now(); b.classList.add("ask"); b.lastElementChild.textContent = T("Press again", "Bonyeza tena"); setTimeout(() => { if (Date.now() - stopAt >= 3900) { b.classList.remove("ask"); b.lastElementChild.textContent = T("Stop", "Simamisha"); } }, 4000); }
});
$("seek").oninput = () => { texts[kind] = $("seek").value; seek(); }; $("seek").onkeydown = e => { if (e.key === "Enter") { e.target.blur(); seek(1); } }; $("fileIn").onchange = e => sendFile(e.target.files[0]);
$("desks").onclick = e => { const b = e.target.closest("[data-id]"); if (b) join(b.dataset.id); }; $("change").onclick = () => { leave(); put(""); say(""); pick(true); };
addEventListener("offline", () => line?.open ? say(T("No internet. The direct line goes on.", "Hakuna intaneti. Muunganisho wa moja kwa moja unaendelea.")) : say(T("No internet on this phone. The computer goes on as normal.", "Simu haina intaneti. Kompyuta inaendelea kama kawaida."), true)); addEventListener("online", () => { if (id && !line?.open) { joined = false; say(T("Asking the computer…", "Naiuliza kompyuta…")); paint(); greet(); } });
/* back from another app: ask again whether the computer is there */
document.addEventListener("visibilitychange", () => { if (!document.hidden && id) { if (!line?.open) { joined = false; paint(); } greet(); } });
setInterval(() => { if (!id && me && !$("pick").hidden) pick(true); const o = [...waits.values()].filter(w => !w.hello)[0]; if (o && Date.now() - o.t > (o.find ? 12000 : 6000)) { waits.clear(); guess = null; say(T("The computer does not answer. The slide may not have moved.", "Kompyuta haijibu. Huenda slaidi haikubadilika."), true); paint(); } }, 1500);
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
