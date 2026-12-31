/* Phone control, the side of the computer. While it is switched on, this desk writes what is on the screen to desks/{id},
   and a phone of the projector team sends its presses to desks/{id}/press. No server is needed. Without internet the desk works as always.
   A press that comes late is thrown away, so the slides never move by themselves afterwards. */
import { db } from "../../firebase-config.js";
import { able, answer } from "./jwt-link.js";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const get = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const T = (e, s) => window.JWTLang?.now === "sw" ? s : e, LATE = 8000;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* me: who is signed in. state(): what is on the screen. act(press): does it, and gives back what to say. file(f): opens a file that came from the phone. */
export function phoneControl({ me, state, act, note, file }) {
  let id = get("jwt_desk_id"); if (!/^[a-z0-9]{12,30}$/.test(id)) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join(""); put("jwt_desk_id", id); }
  const ref = doc(db, "desks", id), on = () => get("jwt_desk_phone") === "1", name = () => get("jwt_desk_name") || T("Church computer", "Kompyuta ya kanisa");
  let stops = [], beat = 0, timer = 0, last = "", done = [], said = "", ahead = -Infinity, live = false, free = null, asked = false, why = "", who = "", link = null, turn = Promise.resolve();
  const now = () => Date.now() + (Number.isFinite(ahead) ? ahead : 0);
  const btn = document.getElementById("phoneBtn"), box = document.createElement("dialog"); document.getElementById("phoneBox")?.remove(); box.id = "phoneBox"; box.innerHTML = `<form method="dialog"><h2>${T("Phone control", "Kuongoza kwa simu")}</h2><p class="fine">${T("A leader or a person of the projector team moves the slides from a phone in the hall. He can also choose a song, a verse or a file on the phone. Put both on the same Wi-Fi or hotspot. They need internet for a moment to find each other, and then go on without it.", "Kiongozi au mtu wa projekta anabadilisha slaidi kwa simu akiwa ukumbini. Anaweza pia kuchagua wimbo, mstari au faili kwenye simu. Weka vyote kwenye Wi-Fi au hotspot moja. Vinahitaji intaneti kwa muda mfupi ili vikutane, kisha vinaendelea bila intaneti.")}</p><label>${T("Name of this computer", "Jina la kompyuta hii")}<input id="phoneName" maxlength="40" autocomplete="off"></label><p id="phoneSay" class="fine" role="status"></p><div class="row"><button class="btn gold" type="button" id="phoneSwitch"></button><button class="btn" value="no">${T("Close", "Funga")}</button></div></form>`; document.body.append(box);
  const $ = i => box.querySelector("#" + i);
  const paint = () => {
    btn?.setAttribute("aria-pressed", String(on())); btn?.classList.toggle("is-on", on() && live); $("phoneSwitch").textContent = on() ? T("Switch off", "Zima") : T("Switch on", "Washa");
    $("phoneSay").textContent = why || (!on() ? T("It is off.", "Imezimwa.") : !live ? T("Switching on. If this stays, check the internet.", "Inawashwa. Ikibaki hivi, angalia intaneti.") : who || T("It is on. On the phone open the menu, Leading, Phone control, and choose this name.", "Imewashwa. Kwenye simu fungua menyu, Leading, Phone control, kisha chagua jina hili."));
  };
  /* ---------- what is on the screen, for the phone ---------- */
  const publish = async force => {
    const s = { ...state(), done: done.join(" "), said }; link?.all({ s, name: name() }); if (!live && !force) return; const k = JSON.stringify(s) + name(); if (!force && k === last) return; last = k;
    try { await setDoc(ref, { name: name(), by: me.uid, byName: me.name, s, at: serverTimestamp() }); why = ""; }
    catch (e) { last = ""; why = e?.code === "permission-denied" ? T("The database does not allow phone control for this account.", "Hifadhidata hairuhusu akaunti hii.") : T("It did not reach the internet.", "Haikufika kwenye intaneti."); paint(); }
  };
  const changed = () => { if (!live && !link?.n) return; clearTimeout(timer); timer = setTimeout(publish, 120); };
  /* ---------- the presses of the phone ---------- */
  const LATER = () => T("That press came too late and was not used.", "Mguso huo ulichelewa, haukutumika.");
  /* one after the other, also when a song or a chapter needs a moment to open */
  const work = (p, id, at) => { turn = turn.then(async () => { done = [...done.slice(-5), id];
    if (p.do === "hello") { who = T("Connected: ", "Imeunganishwa: ") + p.byName; note(T("Phone connected: ", "Simu imeunganishwa: ") + p.byName); said = ""; }
    else { if (!at || now() - at > LATE) said = LATER(); else { try { said = await act(p) || ""; } catch (e) { console.error("Phone press", e); said = T("That did not work.", "Haikufanya kazi."); } who = T("Last press: ", "Mguso wa mwisho: ") + p.byName; } }
    clearTimeout(timer); publish(true); paint(); }); };
  const take = d => { const p = d.data(); deleteDoc(doc(db, "desks", id, "press", d.id)).catch(() => {}); work(p, d.id, p.at?.toMillis?.() || 0); };
  /* the direct line. The name comes from the call, which the database has checked */
  const direct = { up: (l, w) => { who = T("Connected directly: ", "Imeunganishwa moja kwa moja: ") + w.name; note(T("Phone connected directly, also without internet: ", "Simu imeunganishwa moja kwa moja, hata bila intaneti: ") + w.name); publish(true); paint(); }, gone: w => { who = T("The direct line ended: ", "Muunganisho wa moja kwa moja umekatika: ") + w.name; paint(); },
    word: (m, l, w) => { if (m.p && typeof m.id === "string") work({ ...m.p, by: w.uid, byName: w.name }, m.id.slice(0, 40), Number(m.p.t) || 0); },
    part: c => { const n = Math.round(c.n / c.size * 100); if (n !== c.told) { c.told = n; note(T("Coming from the phone: ", "Inakuja kutoka simu: ") + c.name + " " + n + "%"); } },
    file: (f, fid, l, w) => { l.say({ f: fid, got: 1 }); note(T("Opening from the phone: ", "Inafungua kutoka simu: ") + f.name); turn = turn.then(async () => { let t; try { t = await file(f); l.say({ f: fid, ok: String(t || f.name).slice(0, 120) }); who = f.name + ", " + w.name; note(T("From the phone, on the screen: ", "Kutoka simu, kwenye skrini: ") + (t || f.name)); } catch (e) { l.say({ f: fid, bad: String(e?.message || e).slice(0, 200) }); note(e?.message || ""); } publish(true); paint(); }); } };
  const start = async () => {
    if (stops.length || !on()) return; let first = true;
    stops.push(onSnapshot(ref, s => { if (s.metadata?.hasPendingWrites) return; const at = s.data()?.at?.toMillis?.(); if (at) { ahead = Math.max(ahead, at - Date.now()); if (!live) { live = true; paint(); } } }, () => {}));
    await publish(true); if (!on()) return;
    stops.push(onSnapshot(collection(db, "desks", id, "press"), s => {
      const N = s.docChanges().filter(c => c.type === "added").map(c => c.doc);
      if (first) { first = false; /* what waited from an earlier time is not done any more, except a phone that wants to join */ N.forEach(d => d.data().do === "hello" ? take(d) : deleteDoc(doc(db, "desks", id, "press", d.id)).catch(() => {})); return; }
      N.sort((a, b) => (a.data().at?.toMillis?.() || 0) - (b.data().at?.toMillis?.() || 0)).forEach(take);
    }, () => { why = T("The presses of the phone cannot be read here.", "Miguso ya simu haisomeki hapa."); paint(); }));
    if (able) link = answer(db, id, direct);
    beat = setInterval(() => publish(true), 60000);
  };
  const stop = () => { link?.stop(); link = null; stops.forEach(f => f()); stops = []; clearInterval(beat); clearTimeout(timer); live = false; last = ""; who = ""; free?.(); free = null; asked = false; paint(); };
  /* two windows of the desk on one computer: only one of them listens, or every press would count twice */
  const sync = () => { if (!on()) return stop(); if (asked) return; asked = true; if (navigator.locks) navigator.locks.request("jwt-desk-phone", () => on() ? new Promise(r => { free = r; start(); }) : null).catch(() => {}); else start(); paint(); };
  addEventListener("storage", e => { if (e.key === "jwt_desk_phone") sync(); else if (e.key === "jwt_desk_name") changed(); });
  $("phoneSwitch").onclick = async () => { const v = !on(); put("jwt_desk_name", $("phoneName").value.trim() || name()); put("jwt_desk_phone", v ? "1" : "0"); why = ""; if (!v) { stop(); deleteDoc(ref).catch(() => {}); } sync(); paint(); };
  $("phoneName").onchange = () => { put("jwt_desk_name", $("phoneName").value.trim()); changed(); };
  sync(); paint();
  return { open() { $("phoneName").value = name(); paint(); box.showModal(); }, changed, stop };
}
