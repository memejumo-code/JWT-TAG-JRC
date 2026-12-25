/* Notification bell: practice completions, assessments and rehearsal updates
   addressed to the signed-in user. Uses the existing notifications/{uid}/items records. */
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/* Sounds are made on the device, so they need no download and work offline. */
const SOUNDS = { bell: "Church bell", harp: "Harp", chime: "Soft chime", keys: "Piano", drop: "Water drop", off: "Silent" };
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let audio = null;
const unlock = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); };
["pointerdown", "keydown"].forEach(e => addEventListener(e, unlock, { once: true, passive: true }));
export function playBell(kind = pref("jwt_bell_sound", "bell"), volume = Number(pref("jwt_bell_volume", "70")) / 100) {
  if (kind === "off" || !audio || audio.state !== "running" || !volume) return false;
  const t0 = audio.currentTime + .02, out = audio.createGain(), room = audio.createDelay(.5), back = audio.createGain();
  out.gain.value = volume * .55; room.delayTime.value = .17; back.gain.value = .24;
  out.connect(audio.destination); out.connect(room); room.connect(back); back.connect(room); back.connect(audio.destination);
  const note = (f, at, len, vol, type = "sine", glide = 0) => { const o = audio.createOscillator(), g = audio.createGain(), t = t0 + at; o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + len * .35); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .05); };
  /* a cast bell is not harmonic: hum, prime, tierce, quint, nominal */
  const strike = (f, at, v) => [[.5, .5, 3.2], [1, .8, 2.4], [1.19, .45, 1.8], [1.5, .3, 1.4], [2, .55, 1.3], [2.74, .22, .7], [3.76, .12, .4]].forEach(([m, a, l]) => note(f * m, at, l, a * v * .4));
  if (kind === "bell") { strike(392, 0, 1); strike(523.25, .42, .8); }
  else if (kind === "harp") [523.25, 659.26, 783.99, 1046.5, 1318.5].forEach((f, i) => { note(f, i * .085, 1.5, .34, "triangle"); note(f * 2, i * .085, .6, .07); });
  else if (kind === "chime") [[880, 0], [1318.5, .16]].forEach(([f, a]) => { note(f, a, 1.7, .4); note(f * 2.76, a, .5, .07); });
  else if (kind === "keys") [[261.63, 0], [329.63, .02], [392, .04], [587.33, .30]].forEach(([f, a]) => { note(f, a, 1.7, .30, "triangle"); note(f * 2, a, .8, .09); });
  else [[620, 0, 1240], [780, .19, 1560]].forEach(([f, a, g]) => note(f, a, .26, .5, "sine", g));
  return true;
}
function ring(button) { button.classList.remove("ringing"); void button.offsetWidth; button.classList.add("ringing"); setTimeout(() => button.classList.remove("ringing"), 2000); playBell(); try { if (pref("jwt_bell_sound", "bell") !== "off") navigator.vibrate?.([30, 60, 30]); } catch {} }

export function mountBell(db, uid) {
  const button = document.getElementById("jwtBell"), panel = document.getElementById("jwtBellPanel");
  if (!button || !panel) return;
  const badge = button.querySelector(".bell-count"), list = panel.querySelector("[data-list]");
  const close = () => { panel.hidden = true; button.setAttribute("aria-expanded", "false"); };
  button.hidden = false;
  const tools = document.createElement("div");
  tools.className = "bell-tools";
  tools.innerHTML = '<select aria-label="Notification sound">' + Object.entries(SOUNDS).map(([k, v]) => '<option value="' + k + '">' + v + "</option>").join("") + '</select><input type="range" min="0" max="100" step="5" aria-label="Notification volume"><button type="button">Hear it</button>';
  const [pick, volume, test] = tools.children;
  pick.value = pref("jwt_bell_sound", "bell"); volume.value = pref("jwt_bell_volume", "70");
  const hear = () => { unlock(); setTimeout(() => ring(button), 60); };
  pick.onchange = () => { keep("jwt_bell_sound", pick.value); hear(); };
  volume.onchange = () => { keep("jwt_bell_volume", volume.value); hear(); };
  test.onclick = hear;
  panel.querySelector("h3").after(tools);
  let known = null, unread = 0;
  /* app updates are counted with the notifications and stand at the top of the list */
  const update = document.createElement("div"); tools.after(update);
  const total = () => { const w = window.JWTWaiting, n = unread + (w?.count || 0); badge.hidden = !n; badge.textContent = n; button.setAttribute("aria-label", n ? "Notifications: " + unread + " unread, app updates waiting: " + (w?.count || 0) : "Notifications");
    update.replaceChildren(); if (!w) return; const row = document.createElement("button"), t = document.createElement("strong"), s = document.createElement("span"); row.type = "button"; row.className = "bell-item unread"; t.textContent = w.count === 1 ? "1 app update is ready" : w.count + " app updates are ready"; s.textContent = w.titles.join(". ") + ". Tap to update."; row.append(t, s); row.onclick = () => { close(); w.open(); }; update.append(row); };
  addEventListener("jwt:waiting", total); total();
  button.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-expanded", String(!panel.hidden));
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { close(); button.focus(); } });
  document.addEventListener("click", e => { if (!panel.contains(e.target) && !button.contains(e.target)) close(); });

  onSnapshot(query(collection(db, "notifications", uid, "items"), orderBy("createdAt", "desc"), limit(30)), snapshot => {
    /* the first load is quiet; only something that arrives after it rings */
    const ids = snapshot.docs.map(d => d.id), fresh = known && snapshot.docs.some(d => !known.has(d.id) && d.data().read !== true);
    known = new Set([...(known || []), ...ids]);
    if (fresh) ring(button);
    unread = snapshot.docs.filter(d => d.data().read !== true).length;
    total();
    list.replaceChildren();
    if (!snapshot.size) { list.textContent = "Nothing new. Practice and rehearsal updates will appear here."; return; }
    snapshot.docs.forEach(item => {
      const n = item.data(), row = document.createElement("button"), title = document.createElement("strong"), text = document.createElement("span"), when = document.createElement("small");
      row.type = "button";
      row.className = "bell-item" + (n.read === true ? "" : " unread");
      title.textContent = n.title || "JWT update";
      text.textContent = n.message || "";
      when.textContent = " " + (n.createdAt?.toDate?.().toLocaleString() || "Just now");
      row.append(title, text, when);
      if (n.read !== true) row.addEventListener("click", async () => {
        row.disabled = true;
        try { await updateDoc(doc(db, "notifications", uid, "items", item.id), { read: true, readAt: serverTimestamp() }); }
        catch (error) { row.disabled = false; console.warn("Notification not marked as read:", error); }
      });
      list.append(row);
    });
  }, error => { list.textContent = "Notifications could not load: " + error.message; });
}
