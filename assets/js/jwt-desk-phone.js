/* Phone control, the side of the computer. While it is switched on, this desk writes what is on the screen to desks/{id},
   and a phone of the projector team sends its presses to desks/{id}/press. No server is needed. Without internet the desk works as always.
   A press that comes late is thrown away, so the slides never move by themselves afterwards. */
import { db } from "../../firebase-config.js";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const get = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const T = (e, s) => window.JWTLang?.now === "sw" ? s : e, LATE = 8000;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* me: who is signed in. state(): what is on the screen. act(press): does it, and gives back what to say. */
export function phoneControl({ me, state, act, note }) {
  let id = get("jwt_desk_id"); if (!/^[a-z0-9]{12,30}$/.test(id)) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join(""); put("jwt_desk_id", id); }
  const ref = doc(db, "desks", id), on = () => get("jwt_desk_phone") === "1", name = () => get("jwt_desk_name") || T("Church computer", "Kompyuta ya kanisa");
  let stops = [], beat = 0, timer = 0, last = "", done = [], said = "", ahead = -Infinity, live = false, free = null, asked = false, why = "", who = "";
  const now = () => Date.now() + (Number.isFinite(ahead) ? ahead : 0);
  const btn = document.getElementById("phoneBtn"), box = document.createElement("dialog"); document.getElementById("phoneBox")?.remove(); box.id = "phoneBox"; box.innerHTML = `<form method="dialog"><h2>${T("Phone control", "Kuongoza kwa simu")}</h2><p class="fine">${T("A leader or a person of the projector team moves the slides from a phone in the hall. The computer and the phone both need internet.", "Kiongozi au mtu wa projekta anabadilisha slaidi kwa simu akiwa ukumbini. Kompyuta na simu zote zinahitaji intaneti.")}</p><label>${T("Name of this computer", "Jina la kompyuta hii")}<input id="phoneName" maxlength="40" autocomplete="off"></label><p id="phoneSay" class="fine" role="status"></p><div class="row"><button class="btn gold" type="button" id="phoneSwitch"></button><button class="btn" value="no">${T("Close", "Funga")}</button></div></form>`; document.body.append(box);
  const $ = i => box.querySelector("#" + i);
  const paint = () => {
    btn?.setAttribute("aria-pressed", String(on())); btn?.classList.toggle("is-on", on() && live); $("phoneSwitch").textContent = on() ? T("Switch off", "Zima") : T("Switch on", "Washa");
    $("phoneSay").textContent = why || (!on() ? T("It is off.", "Imezimwa.") : !live ? T("Switching on. If this stays, check the internet.", "Inawashwa. Ikibaki hivi, angalia intaneti.") : who || T("It is on. On the phone open the menu, Leading, Phone control, and choose this name.", "Imewashwa. Kwenye simu fungua menyu, Leading, Phone control, kisha chagua jina hili."));
  };
  /* ---------- what is on the screen, for the phone ---------- */
  const publish = async force => {
    if (!live && !force) return; const s = { ...state(), done: done.join(" "), said }, k = JSON.stringify(s) + name(); if (!force && k === last) return; last = k;
    try { await setDoc(ref, { name: name(), by: me.uid, byName: me.name, s, at: serverTimestamp() }); why = ""; }
    catch (e) { last = ""; why = e?.code === "permission-denied" ? T("The database does not allow phone control for this account.", "Hifadhidata hairuhusu akaunti hii.") : T("It did not reach the internet.", "Haikufika kwenye intaneti."); paint(); }
  };
  const changed = () => { if (!live) return; clearTimeout(timer); timer = setTimeout(publish, 120); };
  /* ---------- the presses of the phone ---------- */
  const take = d => {
    const p = d.data(), at = p.at?.toMillis?.() || 0; deleteDoc(doc(db, "desks", id, "press", d.id)).catch(() => {}); done = [...done.slice(-5), d.id];
    if (p.do === "hello") { who = T("Connected: ", "Imeunganishwa: ") + p.byName; note(T("Phone connected: ", "Simu imeunganishwa: ") + p.byName); said = ""; }
    else { if (!at || now() - at > LATE) said = T("That press came too late and was not used.", "Mguso huo ulichelewa, haukutumika."); else { try { said = act(p) || ""; } catch (e) { console.error("Phone press", e); said = T("That did not work.", "Haikufanya kazi."); } who = T("Last press: ", "Mguso wa mwisho: ") + p.byName; } }
    clearTimeout(timer); publish(true); paint();
  };
  const start = async () => {
    if (stops.length || !on()) return; let first = true;
    stops.push(onSnapshot(ref, s => { if (s.metadata?.hasPendingWrites) return; const at = s.data()?.at?.toMillis?.(); if (at) { ahead = Math.max(ahead, at - Date.now()); if (!live) { live = true; paint(); } } }, () => {}));
    await publish(true); if (!on()) return;
    stops.push(onSnapshot(collection(db, "desks", id, "press"), s => {
      const N = s.docChanges().filter(c => c.type === "added").map(c => c.doc);
      if (first) { first = false; /* what waited from an earlier time is not done any more, except a phone that wants to join */ N.forEach(d => d.data().do === "hello" ? take(d) : deleteDoc(doc(db, "desks", id, "press", d.id)).catch(() => {})); return; }
      N.sort((a, b) => (a.data().at?.toMillis?.() || 0) - (b.data().at?.toMillis?.() || 0)).forEach(take);
    }, () => { why = T("The presses of the phone cannot be read here.", "Miguso ya simu haisomeki hapa."); paint(); }));
    beat = setInterval(() => publish(true), 60000);
  };
  const stop = () => { stops.forEach(f => f()); stops = []; clearInterval(beat); clearTimeout(timer); live = false; last = ""; who = ""; free?.(); free = null; asked = false; paint(); };
  /* two windows of the desk on one computer: only one of them listens, or every press would count twice */
  const sync = () => { if (!on()) return stop(); if (asked) return; asked = true; if (navigator.locks) navigator.locks.request("jwt-desk-phone", () => on() ? new Promise(r => { free = r; start(); }) : null).catch(() => {}); else start(); paint(); };
  addEventListener("storage", e => { if (e.key === "jwt_desk_phone") sync(); else if (e.key === "jwt_desk_name") changed(); });
  $("phoneSwitch").onclick = async () => { const v = !on(); put("jwt_desk_name", $("phoneName").value.trim() || name()); put("jwt_desk_phone", v ? "1" : "0"); why = ""; if (!v) { stop(); deleteDoc(ref).catch(() => {}); } sync(); paint(); };
  $("phoneName").onchange = () => { put("jwt_desk_name", $("phoneName").value.trim()); changed(); };
  sync(); paint();
  return { open() { $("phoneName").value = name(); paint(); box.showModal(); }, changed, stop };
}
