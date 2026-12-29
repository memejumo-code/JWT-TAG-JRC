/* All messages in one place, like SMS: one line for each sender with the number of new messages, and the messages of that sender when it is opened.
   Leaders write to the whole team here. The private chat with the Super Admin is one of the lines. */
import { auth, db } from "../../firebase-config.js";
import { deleteDoc, setDoc, doc, collection, getDocs, onSnapshot, query, where, orderBy, limit, limitToLast } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { ready, send, bubbles, ticks, mark } from "./jwt-help.js";
import { KIND, ico, esc, link, watch, seenFrom, openedFrom, tell, sms } from "./jwt-notice.js";
import * as SIM from "./jwt-sim.js";
const $ = i => document.getElementById(i), LEAD = ["admin", "music_director", "super_admin"], ms = t => t?.toMillis?.() || Number(t) || Date.now(), get = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const W = (e, w) => window.JWTLang?.now === "sw" ? w : e;
const me = await ready; if (!me) location.replace(auth.currentUser ? "index.html" : "login.html"); else {
  document.body.classList.remove("jwt-auth-pending"); const lead = LEAD.includes(me.role), boss = me.role === "super_admin";
  $("toAll").hidden = !lead; $("toAll").innerHTML = ico("edit") + `<span>${W("Write to the team", "Andika kwa timu")}</span>`; $("toSound").innerHTML = ico("bell"); $("toSound").setAttribute("aria-label", W("Sound and permission", "Sauti na ruhusa")); $("toSound").title = W("Sound and permission", "Sauti na ruhusa");
  $("mtBack").setAttribute("aria-label", W("Back to all messages", "Rudi kwenye ujumbe wote")); $("mtEmpty").firstElementChild.textContent = W("Choose a line to read its messages.", "Chagua mstari kusoma ujumbe wake."); $("none").textContent = W("No messages yet. New songs, services and rehearsals come here.", "Hakuna ujumbe bado. Nyimbo mpya, ibada na mazoezi zinakuja hapa."); $("mtText").placeholder = W("Write a message", "Andika ujumbe"); $("mtText").setAttribute("aria-label", $("mtText").placeholder); $("mtSend").innerHTML = ico("arrow"); $("mtSend").setAttribute("aria-label", W("Send", "Tuma")); $("mtSend").title = W("Send", "Tuma");
  const win = (b, d) => { $(b).onclick = () => $(d).showModal(); $(d).addEventListener("click", e => { if (e.target.closest("[data-shut]") || e.target === $(d)) $(d).close(); }); }; win("toAll", "write"); $("toSound").onclick = () => { location.href = "settings.html#ring"; }; if (location.hash === "#ring") location.replace("settings.html#ring"); if (boss) $("form").insertAdjacentHTML("beforeend", `<a class="mt-one" href="support.html">${W("Write to one person instead", "Mwandikie mtu mmoja")}</a>`);
  const day = t => { const d = new Date(t), n = new Date(), y = new Date(n - 864e5); return d.toDateString() === n.toDateString() ? W("Today", "Leo") : d.toDateString() === y.toDateString() ? W("Yesterday", "Jana") : d.toLocaleDateString(W("en-GB", "sw-TZ"), { weekday: "long", day: "numeric", month: "long" }); }, clock = t => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), short = t => new Date(t).toDateString() === new Date().toDateString() ? clock(t) : new Date(t).toLocaleDateString(W("en-GB", "sw-TZ"), { day: "numeric", month: "short" }), ini = n => String(n || "J").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
  let team = [], mine = [], chats = [], fresh = {}, now = "", stop = null, docs = [], since = 0;

  /* the Super Admin sees whom a message to the team has reached, and who has read it */
  let use = null, all = null; if (boss) { onSnapshot(collection(db, "appUse"), s => { use = new Map(s.docs.map(d => [d.id, d.data()])); body(); }, () => {}); onSnapshot(query(collection(db, "users"), where("status", "==", "active")), s => { all = s.docs.map(d => ({ id: d.id, n: d.data().displayName || d.data().email || "Member" })).sort((a, b) => a.n.localeCompare(b.n)); body(); soon(); }, () => {}); }
  const shown = new Set(), report = x => { if (!boss || !use || !all) return ""; const P = all.filter(p => p.id !== x.by), S = [], G = [], N = []; P.forEach(p => { const u = use.get(p.id), seen = Math.max(0, ...Object.values(u?.devices || {}).flatMap(d => [Number(d?.seen) || 0, Number(d?.by?.[x.by]) || 0])); (seen >= x.when ? S : ms(u?.at || 0) >= x.when && u?.at ? G : N).push(p.n); }); const row = (t, L) => L.length ? `<p><b>${t} ${L.length}</b> ${esc(L.join(", "))}</p>` : ""; return `<details class="mt-got own" data-r="${esc(x.id)}"${shown.has(x.id) ? " open" : ""}><summary>Seen ${S.length}, delivered ${S.length + G.length} of ${P.length}</summary>${row("Seen", S)}${row("Delivered, not opened yet", G)}${row("Not delivered yet", N)}</details>`; };
  $("mtMsgs").addEventListener("toggle", e => { const k = e.target.dataset?.r; if (k) e.target.open ? shown.add(k) : shown.delete(k); }, true);

  /* ---------- the lines ---------- */
  const chatSeen = id => { try { return Number(JSON.parse(get("jwt_chat_seen", "{}"))[id]) || 0; } catch { return 0; } }, chatRead = id => { let o = {}; try { o = JSON.parse(get("jwt_chat_seen", "{}")); } catch {} o[id] = Date.now(); put("jwt_chat_seen", JSON.stringify(o)); };
  const waits = c => boss ? c.newForAdmin : c.newForMember;
  function lines() {
    const M = new Map(), add = (id, o, x) => { let t = M.get(id); if (!t) M.set(id, t = { id, items: [], news: 0, at: 0, ...o }); t.items.push(x); if (x.when > t.at) { t.at = x.when; t.last = x.title && x.text ? x.title + ": " + x.text : x.title || x.text; } if (x.isNew) t.news++; };
    team.forEach(x => { const own = x.by === me.uid, when = ms(x.at); add(own ? "t=me" : "t=" + x.by, own ? { name: W("Sent by me", "Nilizotuma"), sub: W("To the whole team", "Kwa timu yote"), icon: "edit" } : { name: x.byName || "JWT", sub: W("To the whole team", "Kwa timu yote"), by: x.by }, { id: x.id, kind: x.kind, title: x.title, text: x.text, when, href: link(x.href), by: x.by, team: true, isNew: !own && when > seenFrom(x.by) }); });
    mine.forEach(x => add("t=hub", { name: "JWT Hub", sub: W("Only for you", "Kwako tu"), icon: "bell" }, { id: x.id, kind: KIND[x.kind] ? x.kind : "me", title: x.title || "JWT news", text: x.message || "", when: ms(x.createdAt), href: x.kind === "update" ? "" : link(x.href), update: x.kind === "update", isNew: x.read !== true }));
    chats.forEach(c => { const when = ms(c.lastAt); M.set("c=" + c.id, { id: "c=" + c.id, chat: c.id, name: boss ? c.name || W("Member", "Mwanachama") : "Super Admin", sub: W("Private chat", "Mazungumzo ya faragha"), icon: boss ? "" : "shield", items: [], at: when, last: (c.lastBy === me.uid ? W("You: ", "Wewe: ") : "") + (c.lastText || ""), news: waits(c) ? fresh[c.id]?.n || 1 : 0 }); });
    if (!boss && !chats.length) M.set("c=" + me.uid, { id: "c=" + me.uid, chat: me.uid, name: "Super Admin", sub: W("Private chat", "Mazungumzo ya faragha"), icon: "shield", items: [], at: 0, last: W("Ask anything about JWT here.", "Uliza chochote kuhusu JWT hapa."), news: 0 });
    /* the Super Admin may open a chat with a member who has none yet */
    const h = decodeURIComponent(location.hash.slice(1)), p = boss && h.startsWith("c=") && !M.has(h) && all?.find(x => "c=" + x.id === h); if (p) M.set(h, { id: h, chat: p.id, name: p.n, sub: W("Private chat", "Mazungumzo ya faragha"), icon: "", items: [], at: 0, last: W("No messages yet", "Hakuna ujumbe bado"), news: 0 });
    return [...M.values()].sort((a, b) => b.at - a.at);
  }
  let rows = []; const find = id => rows.find(t => t.id === id);
  function list() {
    rows = lines(); const top = $("list").scrollTop; $("none").hidden = !!rows.length;
    $("list").innerHTML = rows.map(t => `<li><a href="#${esc(t.id)}" class="${t.news ? "new" : ""}"${t.id === now ? ' aria-current="true"' : ""}><i class="mt-num"${t.news ? ` aria-label="${t.news} ${W("new", "mpya")}">${t.news > 99 ? "99" : t.news}` : ">"}</i><span class="mt-face" aria-hidden="true">${t.icon ? ico(t.icon) : esc(ini(t.name))}</span><span class="mt-say"><b>${esc(t.name)}</b><small>${esc(t.last)}</small></span><time>${t.at ? short(t.at) : ""}</time></a></li>`).join(""); $("list").scrollTop = top;
  }
  /* how many messages of a chat are new: those of the other side after I last looked or wrote */
  const counts = () => chats.filter(waits).forEach(async c => { const k = ms(c.lastAt); if (fresh[c.id]?.k === k) return; fresh[c.id] = { k, n: fresh[c.id]?.n || 1 }; const s = await getDocs(query(collection(db, "supportChats", c.id, "messages"), orderBy("at"), limitToLast(40))).catch(() => null); if (!s) return; const D = s.docs.map(d => d.data({ serverTimestamps: "estimate" })), from = Math.max(chatSeen(c.id), ...D.filter(m => m.by === me.uid).map(m => ms(m.at)), 0); fresh[c.id].n = Math.max(1, D.filter(m => (boss ? m.by === c.id : m.by !== me.uid) && ms(m.at) > from).length); list(); });

  /* ---------- one sender ---------- */
  function body(jump) {
    const t = find(now); if (!t) return; const B = $("mtMsgs"), low = jump || B.scrollHeight - B.scrollTop - B.clientHeight < 90, was = B.scrollTop;
    if (t.chat) $("mtSub").textContent = t.sub + here_(t);
    if (t.chat) B.innerHTML = simMix(docs, t.chat) || `<li class="mt-day">${W("No messages yet. Write the first one.", "Hakuna ujumbe bado. Andika wa kwanza.")}</li>`;
    else { let last = "", line = false; B.innerHTML = [...t.items].sort((a, b) => a.when - b.when).map(x => { const d = day(x.when), h = d === last ? "" : `<li class="mt-day">${d}</li>`; last = d; const nw = !line && x.when > since && fresh.now?.has(x.id) ? (line = true, `<li class="mt-new">${W("New", "Mpya")}</li>`) : "", own = x.team && (x.by === me.uid || boss);
      return h + nw + `<li class="${x.by === me.uid ? "me" : ""}"><div class="mt-card"><b>${esc(x.title)}</b>${x.text ? `<p>${esc(x.text)}</p>` : ""}${x.href || x.update && fresh.now?.has(x.id) ? `<div class="mt-act">${x.href ? `<a href="${esc(x.href)}">${W("Open", "Fungua")}</a>` : ""}${x.update && fresh.now?.has(x.id) ? `<button type="button" data-update>${W("Update now", "Sasisha sasa")}</button>` : ""}</div>` : ""}</div><small>${clock(x.when)}${own ? ` <button type="button" class="mt-rm" data-del="${esc(x.id)}">${W("Remove for everyone", "Iondoe kwa wote")}</button>` : ""}</small>${x.team ? report(x) : ""}</li>`; }).join(""); }
    const first = jump && B.querySelector(".mt-new"); B.scrollTop = first ? first.offsetTop - 40 : low ? 1e7 : was;
  }
  /* when the other side was last here */
  const here_ = t => { if (!t.chat) return ""; const c = chats.find(x => x.id === t.chat), at = Math.max(0, ...(boss ? [use?.get(t.chat)?.at, c?.gotMember, c?.readMember] : [c?.gotAdmin, c?.readAdmin]).map(x => x ? ms(x) : 0)); return at ? ". " + W("Last here ", "Alionekana ") + short(at) : ""; };
  /* ---------- messages by the SIM card, without internet (Android only). They stay on the phone and mix into the private chat by time ---------- */
  const simNum = id => { try { return localStorage["jwt_sim_num:" + id] || ""; } catch { return ""; } }, tail = n => (n || "").replace(/[^0-9]/g, "").slice(-9);
  let desk = "";  /* the Super Admin's number, so a member sends and receives by SIM without typing a number */
  const recNum = t => t?.chat ? (boss ? simNum(t.chat) : (simNum(t.chat) || desk)) : "";
  const setNum = (chat, v) => { try { if (v) localStorage["jwt_sim_num:" + chat] = v; else delete localStorage["jwt_sim_num:" + chat]; } catch {} simTell(); simLog = SIM.can() ? SIM.log() : []; simBar(); body(); };
  const simState = s => ({ sending: W("Sending by SIM", "Inatuma kwa SIM"), sent: W("Sent by SIM", "Imetumwa kwa SIM"), got: W("Arrived by SIM", "Imefika kwa SIM"), no: W("NOT sent: ", "Haikutumwa: ") + ({ radio: W("flight mode is on", "hali ya ndege imewashwa"), network: W("no network", "hakuna mtandao"), refused: W("the network refused it, or no SMS balance", "mtandao ulikataa, au hakuna salio la SMS") }[s.why] || W("the phone could not send it", "simu haikuweza kutuma")) }[s.state] || "");
  let simLog = SIM.can() ? SIM.log() : [];
  const simFor = id => { const t = tail(boss ? simNum(id) : (simNum(id) || desk)); return t.length >= 9 ? simLog.filter(x => x.num === t) : []; };
  /* the firestore messages and the SIM messages of this chat, as one list in time */
  function simMix(docs, id) {
    const online = docs.map(d => { const m = d.data({ serverTimestamps: "estimate" }); return { me: m.by === me.uid, text: m.text, at: ms(m.at), tick: tk(d, m) }; }), sim = simFor(id).map(x => ({ me: x.dir === "out", text: x.text, at: x.at, sim: simState(x) }));
    if (!sim.length) return bubbles(docs, me.uid, ticks(chats.find(x => x.id === id), docs, me.uid, boss, use?.get(id)));
    const tick = ticks(chats.find(x => x.id === id), docs, me.uid, boss, use?.get(id));
    const all = [...docs.map(d => { const m = d.data({ serverTimestamps: "estimate" }); return { me: m.by === me.uid, name: m.byName, text: m.text, at: ms(m.at), pend: d.metadata?.hasPendingWrites, foot: m.by === me.uid ? "" : esc(m.byName) + ", ", tk: m.by === me.uid ? () => tick(m) : null }; }), ...sim.map(x => ({ me: x.me, text: x.text, at: x.at, foot: x.me ? W("by SIM ", "kwa SIM ") : W("by SIM · ", "kwa SIM · "), sim: x.sim }))].sort((a, b) => a.at - b.at);
    return all.map(x => `<li class="${x.me ? "me" : ""}"><p>${esc(x.text).replace(/\n/g, "<br>")}</p><small>${x.foot}${x.pend ? (navigator.onLine ? W("sending", "inatuma") : W("waits for internet", "inasubiri intaneti")) : clock(x.at)}${x.sim ? ' <i class="mt-sim">' + esc(x.sim) + "</i>" : x.tk ? x.tk() : ""}</small></li>`).join("");
  }
  const tk = (d, m) => "";
  SIM.onChange(() => { if (!SIM.can()) return; simLog = SIM.log(); if (now && find(now)?.chat) body(); });
  /* the phone needs to know whose number is whose, so a message that comes rings with the right name and opens the right chat */
  const simTell = () => { if (!SIM.can()) return; const map = {}, add = id => { const t = tail(boss ? simNum(id) : (simNum(id) || desk)); if (t.length >= 9) map[t] = { n: boss ? (chats.find(c => c.id === id)?.name) || W("Member", "Mwanachama") : "Super Admin", u: "messages.html#c=" + id }; }; if (boss) chats.forEach(c => add(c.id)); else add(me.uid); SIM.know(map); };
  /* the bar in a private chat. A member needs no number (it is the Super Admin's). The Super Admin sets the member's number once, by hand or from the phone book. When there is no internet, Send goes by SIM on its own, so there is no second button here. */
  function simBar() {
    const B = $("mtSim"), t = find(now); if (!B) return; if (!SIM.can() || !t?.chat) { B.hidden = true; return; }
    const off = !navigator.onLine, saved = simNum(t.chat), num = recNum(t);
    const hint = W("No internet. Your message goes by SIM.", "Hakuna intaneti. Ujumbe wako unakwenda kwa SIM.");
    const wait = W("No internet. Your message waits here and goes when internet returns.", "Hakuna intaneti. Ujumbe unasubiri hapa na utaenda intaneti ikirudi.");
    if (!boss) { if (off) { B.hidden = false; B.innerHTML = `<p class="mt-simhint">${num ? ico("bell") + "<span>" + hint + "</span>" : wait}</p>`; } else B.hidden = true; return; }
    const pick = SIM.canPick && SIM.canPick();
    if (saved) { B.hidden = false; B.innerHTML = `<div class="mt-simset"><span class="mt-simhave">${ico("phone")}${W("SIM number ", "Namba ya SIM ") + esc(saved)}</span><button type="button" class="mt-simlink" data-num>${W("Change", "Badili")}</button></div>${off ? `<p class="mt-simhint">${ico("bell")}<span>${hint}</span></p>` : ""}`; return; }
    B.hidden = false; B.innerHTML = `<div class="mt-simrow"><label>${W("Number of ", "Namba ya ") + esc(t.name)}<input id="mtNum" type="tel" inputmode="tel" value="" placeholder="07..."></label>${pick ? `<button type="button" class="mt-simpick" data-pick>${ico("phone")}<span>${W("From contacts", "Kutoka anwani")}</span></button>` : ""}</div><p>${W("Set the number once. Then a message with no internet goes by SIM, and SIM replies open here.", "Weka namba mara moja. Kisha ujumbe bila intaneti huenda kwa SIM, na majibu ya SIM hufunguka hapa.")}</p>`;
    const inp = B.querySelector("#mtNum"); if (inp) inp.onchange = () => setNum(t.chat, inp.value.trim());
  }
  async function simDo() {
    const t = find(now); if (!t?.chat) return; const num = recNum(t), text = $("mtText").value.trim() || [...simFor(t.chat)].reverse()[0]?.text;
    if (!num) { simBar(); $("mtNum")?.focus(); $("mtSay").textContent = boss ? W("Set the number first.", "Weka namba kwanza.") : W("No number to send to.", "Hakuna namba ya kutumia."); return; } if (!text) { $("mtText").focus(); $("mtSay").textContent = W("Write the message first.", "Andika ujumbe kwanza."); return; }
    if (SIM.state() !== "on") { const ok = await SIM.allow(); if (!ok) { $("mtSay").textContent = SIM.state() === "ask" ? W("SMS is not allowed yet. Open Settings, Apps, JWT Hub, Permissions, SMS.", "SMS bado hairuhusiwi. Fungua Mipangilio, Programu, JWT Hub, Ruhusa, SMS.") : W("This phone cannot send SMS.", "Simu hii haiwezi kutuma SMS."); if (SIM.state() === "ask") SIM.settings(); return; } }
    const r = SIM.send(num, text); if (r) { $("mtSay").textContent = { number: W("The number is not right.", "Namba si sahihi."), long: W("This is too long for SIM. Make it shorter.", "Ni mrefu mno kwa SIM. Ufupishe."), sim: W("Choose one SIM for SMS in the phone's settings.", "Chagua SIM moja ya SMS katika mipangilio ya simu."), many: W("Too many SMS at once. Wait a little.", "SMS nyingi kwa mara moja. Subiri kidogo."), ask: W("Allow SMS first.", "Ruhusu SMS kwanza.") }[r] || W("The phone could not send it.", "Simu haikuweza kutuma."); return; }
    $("mtText").value = ""; grow(); $("mtSay").textContent = ""; simLog = SIM.log(); body();
  }
  /* the Super Admin's number, read for a member so the member sends and receives by SIM without typing a number */
  onSnapshot(doc(db, "settings", "offices"), s => { const c = s.data()?.contact; desk = String(c?.phone || c?.wa || "").replace(/[^\d+]/g, ""); if (!boss) { simTell(); if (now) { simBar(); body(); } } }, () => {});
  const offline = () => { $("mtOff").hidden = true; };  /* no internet now shows inside the SIM bar, with no extra button */
  ["online", "offline"].forEach(e => addEventListener(e, () => { offline(); simBar(); body(); }));
  document.body.addEventListener("click", e => {
    if (e.target.closest("#mtSim [data-pick]")) { const t = find(now); SIM.pick().then(n => { if (n && t?.chat) setNum(t.chat, n); }); }
    else if (e.target.closest("#mtSim [data-num]")) { const t = find(now); if (t?.chat) setNum(t.chat, ""); }
  });
  const readChat = id => { const c = chats.find(x => x.id === id); chatRead(id); if (c && waits(c) && !document.hidden) mark(id, "read", c); if (c && waits(c) && !document.hidden) setDoc(doc(db, "supportChats", id), boss ? { newForAdmin: false } : { newForMember: false }, { merge: true }).catch(() => {}); };
  const readNow = () => { const t = find(now); if (!t || document.hidden) return; if (t.chat) return void readChat(t.chat); const N = t.items.filter(x => x.isNew); if (!N.length) return; N.forEach(x => (fresh.now ||= new Set()).add(x.id)); openedFrom(t.by || "", t.by ? [] : N.map(x => x.id)); };
  function show() {
    const id = decodeURIComponent(location.hash.slice(1)), t = /^[tc]=/.test(id) && find(id); if (!t) { if (/^[tc]=/.test(id) && !show.late) { show.late = setTimeout(() => { show.late = 0; if (!find(id) && location.hash) shut(); }, 6000); return; } if (!/^[tc]=/.test(id)) shut(); return; }
    if (now !== id) { stop?.(); stop = null; docs = []; now = id; fresh.now = new Set(); since = 0; $("mtText").value = ""; $("mtText").style.height = ""; $("mtSay").textContent = ""; }
    document.body.classList.add("mt-in"); $("open").hidden = false; $("mtEmpty").hidden = true; $("mtName").textContent = t.name; $("mtSub").textContent = t.sub + here_(t); offline(); simBar(); $("mtForm").hidden = !t.chat; $("mtHelp").hidden = !(boss && t.chat); if (boss && t.chat) { $("mtHelp").href = "support.html#" + t.chat; $("mtHelp").innerHTML = ico("screen") + `<span>${W("Help on the screen", "Msaada wa skrini")}</span>`; }
    window.JWTChatOpen = t.chat || ""; if (t.chat) stop ||= onSnapshot(query(collection(db, "supportChats", t.chat, "messages"), orderBy("at"), limitToLast(100)), s => { docs = s.docs; body(true); readChat(t.chat); }, () => { $("mtSay").textContent = W("The chat could not be opened. Check your internet.", "Mazungumzo hayakufunguka. Angalia intaneti."); });
    readNow(); list(); body(true);
  }
  function shut() { stop?.(); stop = null; now = ""; window.JWTChatOpen = ""; document.body.classList.remove("mt-in"); $("open").hidden = true; $("mtEmpty").hidden = false; list(); }
  const draw = () => { list(); if (now) { readNow(); body(); const t = find(now); if (!t) location.hash = ""; } else if (/^#[tc]=/.test(location.hash)) show(); };
  addEventListener("hashchange", show); document.addEventListener("visibilitychange", () => { if (!document.hidden && now) readNow(); }); $("mtBack").onclick = () => { location.hash = ""; };
  let due = 0; const soon = () => { clearTimeout(due); due = setTimeout(draw, 40); }; watch((a, b) => { team = a; mine = b; soon(); });
  if (boss) onSnapshot(query(collection(db, "supportChats"), orderBy("lastAt", "desc"), limit(100)), s => { chats = s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })); counts(); simTell(); soon(); }, () => {}); else onSnapshot(doc(db, "supportChats", me.uid), s => { chats = s.exists() ? [{ id: me.uid, ...s.data({ serverTimestamps: "estimate" }) }] : []; counts(); soon(); }, () => {});
  $("mtForm").onsubmit = e => { e.preventDefault(); const T = $("mtText"), t = T.value.trim(), th = find(now); if (!t || !th?.chat) return; if (!navigator.onLine && SIM.can() && recNum(th)) return void simDo(); T.value = ""; grow(); const c = chats.find(x => x.id === th.chat); send(th.chat, boss ? th.name : me.name, t, me.uid, me.name, boss, c ? {} : { [boss ? "newForAdmin" : "newForMember"]: false, sharing: false }).catch(() => { T.value ||= t; $("mtSay").textContent = W("The message was not sent. Try again.", "Ujumbe haukutumwa. Jaribu tena."); }); };
  const grow = () => { const T = $("mtText"); T.style.height = "0"; T.style.height = Math.max(52, Math.min(150, T.scrollHeight + 3)) + "px"; }; $("mtText").oninput = grow; $("mtText").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); $("mtForm").requestSubmit(); } };
  $("mtMsgs").onclick = async e => { const b = e.target.closest("[data-del]"); if (e.target.closest("[data-update]")) return window.JWTCheckUpdate?.(); if (!b || !confirm(W("Remove this message for the whole team?", "Uondoe ujumbe huu kwa timu yote?"))) return; try { await deleteDoc(doc(db, "notices", b.dataset.del)); } catch { $("mtSay").textContent = W("It was not removed. Check your internet.", "Haukuondolewa. Angalia intaneti."); } };
  $("form").onsubmit = async e => { e.preventDefault(); const f = e.target.elements, b = e.submitter, say = t => { $("say").textContent = t; }; b.disabled = true; say("Sending…");
    try { if (await tell({ kind: f.kind.value, title: f.title.value.trim(), text: f.text.value.trim(), href: { song: "member-dashboard.html#songs", service: "member-dashboard.html", rehearsal: "personal-rehearsal.html" }[f.kind.value] || "" })) { say(navigator.onLine ? "Sent to the whole team." : "It is sent when there is internet."); f.title.value = f.text.value = ""; } else say("Only leaders can write to the team."); } catch { say("It was not sent. Check your internet and try again."); } b.disabled = false; };
  /* the settings of the ringing stand in Settings. Here is only a line, while this device does not ring yet */
  import("./jwt-push.js").then(P => { const B = $("ringBox"), draw = () => { const n = P.state(); B.hidden = !["ask", "old"].includes(n); if (B.hidden) return; B.className = "ring-box " + n; B.innerHTML = `<b>${n === "old" ? W("Ringing needs the new app", "Kuita kunahitaji app mpya") : W("This device does not ring yet", "Kifaa hiki bado hakiiti")}</b><div><button type="button">${W("Open the settings", "Fungua mipangilio")}</button></div>`; B.querySelector("button").onclick = () => { location.href = "settings.html#ring"; }; }; draw(); document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); }); });
}
