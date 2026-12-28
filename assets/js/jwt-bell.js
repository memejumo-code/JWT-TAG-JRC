/* Notification bell: practice completions, assessments and rehearsal updates
   addressed to the signed-in user. Uses the existing notifications/{uid}/items records. */
import { collection, query, orderBy, limit, onSnapshot, getDocs, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/* Sounds are made on the device, so they need no download and work offline. */
const SOUNDS = { bell: "Church bell", harp: "Harp", chime: "Soft chime", keys: "Piano", drop: "Water drop", off: "Silent" };
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let audio = null;
const unlock = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); };
["pointerdown", "keydown"].forEach(e => addEventListener(e, unlock, { once: true, passive: true }));
export function playBell(kind = pref("jwt_bell_sound", "bell"), volume = Number(pref("jwt_bell_volume", "70")) / 100) {
  if (kind === "off" || !volume) return false;
  /* a tap on a page that lies over this one does not reach this page, so the sound is opened here when it is needed */
  if (!audio || audio.state !== "running") { try { unlock(); } catch { return false; } if (audio.state !== "running") { const a = audio; let done = false; a.resume?.().then(() => { if (!done && a.state === "running") { done = true; playBell(kind, volume); } }).catch(() => {}); setTimeout(() => { done = true; }, 1500); return false; } }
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

/* For the leaders: requests about people that wait for an answer, answers to their own, and what other leaders changed. */
async function leaderNews(db, uid, who, show) {
  const C = await import("./jwt-changes.js"), me = { uid, name: who.name || "", boss: who.role === "super_admin" }, seenKey = "jwt_changes_seen:" + uid;
  let asks = [], done = [], people = null, seen = Number(pref(seenKey, String(Date.now() - 2 * 864e5)));
  const ms = t => t?.toMillis?.() || Date.now(), page = me.boss ? "super-admin.html" : "music-director/members.html", root = new URL("../../", import.meta.url).href, name = id => people?.get(id)?.displayName || people?.get(id)?.email || "A leader";
  const build = () => { const rows = [];
    asks.forEach(r => { r.targetLead = C.roleOf(people?.get(r.targetUid)) !== "member"; const mine = r.byUid === uid;
      if (r.status === "waiting" && !mine) { const m = C.may(me, r); rows.push({ id: "w" + r.id + (m.ok ? 1 : 0), t: C.title(r), s: C.words(r.change || {}).replace(/^./, c => c.toUpperCase()) + ". " + (m.ok ? "Tap to answer." : m.why), at: ms(r.createdAt), hot: m.ok, top: m.ok, href: root + page + "#requests" }); }
      else if (mine && ["done", "declined"].includes(r.status) && Date.now() - ms(r.decidedAt) < 7 * 864e5) rows.push({ id: "a" + r.id, t: r.decidedByName + (r.status === "done" ? " agreed" : " did not agree"), s: C.title(r).replace(/^.*? asks to /, "You asked to ") + "." + (r.answer ? " " + r.answer : ""), at: ms(r.decidedAt), hot: ms(r.decidedAt) > seen, href: root + page + "#requests" }); });
    const answered = new Set(asks.filter(r => r.byUid === uid).map(r => r.id));
    done.forEach(x => { if (x.actorUid === uid || answered.has(x.details?.request)) return; const [t, s] = C.did(x, name); rows.push({ id: "c" + x.id, t, s, at: ms(x.createdAt), hot: ms(x.createdAt) > seen, href: root + "music-director/audit.html" }); });
    show(rows.sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || b.at - a.at).slice(0, 25)); };
  getDocs(collection(db, "users")).then(s => { people = new Map(s.docs.map(d => [d.id, d.data()])); build(); }).catch(() => {});
  C.watch(db, L => { asks = L; build(); }); setInterval(build, 6e4);
  onSnapshot(query(collection(db, "auditLogs"), orderBy("createdAt", "desc"), limit(30)), s => { done = s.docs.map(d => ({ id: d.id, ...d.data() })); build(); }, () => {});
  return () => { seen = Date.now(); keep(seenKey, String(seen)); build(); };
}

export function mountBell(db, uid, who = {}) {
  const button = document.getElementById("jwtBell"), panel = document.getElementById("jwtBellPanel");
  if (!button || !panel) return;
  const badge = button.querySelector(".bell-count"), list = panel.querySelector("[data-list]");
  let seenAll = null, waits = 0;
  const close = () => { if (!panel.hidden) seenAll?.(); panel.hidden = true; button.setAttribute("aria-expanded", "false"); };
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
  const total = () => { const w = window.JWTWaiting, team = window.JWTTeamNews, n = unread + waits + (team?.count || 0) + (w?.count || 0); badge.hidden = !n; badge.textContent = n; button.setAttribute("aria-label", n ? "Notifications: " + (unread + waits + (team?.count || 0)) + " unread, app updates waiting: " + (w?.count || 0) : "Notifications");
    update.replaceChildren(); { const a = document.createElement("a"), t = document.createElement("strong"), s = document.createElement("span"), c = team?.count || 0; a.className = "bell-item" + (c ? " unread" : ""); a.href = new URL("../../messages.html", import.meta.url).href; t.textContent = c ? (c === 1 ? "1 new team message" : c + " new team messages") : "Team messages"; s.textContent = c ? team.titles.slice(0, 3).join(". ") : "Read them all, or write to the whole team."; a.append(t, s); update.append(a); }
    if (!w) return; const row = document.createElement("button"), t = document.createElement("strong"), s = document.createElement("span"); row.type = "button"; row.className = "bell-item unread"; t.textContent = w.count === 1 ? "1 app update is ready" : w.count + " app updates are ready"; s.textContent = w.titles.join(". ") + ". Tap to update."; row.append(t, s); row.onclick = () => { close(); w.open(); }; update.append(row); };
  addEventListener("jwt:waiting", total); addEventListener("jwt:msgs", total); total();
  button.addEventListener("click", () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    button.setAttribute("aria-expanded", String(!panel.hidden));
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { close(); button.focus(); } });
  document.addEventListener("click", e => { if (!panel.contains(e.target) && !button.contains(e.target)) close(); });

  if (["admin", "music_director", "super_admin"].includes(who.role)) {
    const head = document.createElement("h4"), box = document.createElement("div"); head.textContent = "Changes and requests"; head.className = "bell-head"; head.hidden = true; list.before(head, box); let had = null;
    leaderNews(db, uid, who, rows => {
      head.hidden = !rows.length; waits = rows.filter(r => r.hot).length; total();
      const fresh = had && rows.some(r => r.hot && !had.has(r.id)); had = new Set([...(had || []), ...rows.map(r => r.id)]); if (fresh) ring(button);
      box.replaceChildren(...rows.map(r => { const a = document.createElement("a"), t = document.createElement("strong"), s = document.createElement("span"), w = document.createElement("small"); a.className = "bell-item" + (r.hot ? " unread" : ""); a.href = r.href; t.textContent = r.t; s.textContent = r.s; w.textContent = " " + new Date(r.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); a.append(t, s, w); return a; }));
    }).then(f => { seenAll = f; }).catch(() => {});
  }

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
  }, error => { list.textContent = "Your own news could not load now."; console.warn("Notifications:", error); });
}
