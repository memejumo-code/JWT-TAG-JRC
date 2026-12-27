/* The first start: what JWT Hub is, what it does now, the rules and privacy. Each person reads it once. */
import { ABOUT, WELCOME } from "./jwt-about-text.js";
import { root, setWelcome, getUse, sms } from "./jwt-notice.js";
const HOME = ["index.html", "member-dashboard.html", "super-admin.html", "overseers.html", "music-director/studio.html"], here = location.href.split(/[?#]/)[0].slice(root.length) || "index.html", KEY = u => "jwt_welcome:" + u;
const any = () => { try { localStorage.setItem("jwt_welcome_any", "1"); } catch {} };
const get = k => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
export async function offer(db, me) {
  if (!HOME.includes(here) || get(KEY(me.uid)) >= WELCOME || document.querySelector("dialog[open]")) return;
  try { if (((await getUse()).welcome || 0) >= WELCOME) { any(); return put(KEY(me.uid), WELCOME); } } catch { if (!navigator.onLine) return; }
  show(me);
}
function show(me) {
  const canAsk = "Notification" in window && Notification.permission === "default" && !window.JWTAndroid, d = document.createElement("dialog"), P = [...ABOUT, { title: "Messages", html: `<p>When there is a new song, a service or a rehearsal, a message drops from the top of JWT with a sound, like an SMS. All messages stay under the bell.</p>${canAsk ? '<p>JWT can also tell you while it is open behind other windows.</p><button type="button" data-ask>Allow messages on this device</button>' : ""}<p>You can read all this again under Help, About JWT Hub.</p>` }]; let i = 0;
  d.className = "wel"; d.dataset.nohelp = ""; d.setAttribute("aria-label", "Welcome to JWT Hub"); d.addEventListener("cancel", e => e.preventDefault());
  const paint = () => { const last = i === P.length - 1; d.innerHTML = `<div class="wel-top"><img src="${root}assets/icons/app/icon-192.png" alt=""><div><small>${i + 1} of ${P.length}</small><h2>${P[i].title}</h2></div></div><div class="wel-body" tabindex="0">${P[i].html}</div><div class="wel-dots">${P.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div class="wel-do">${i ? '<button type="button" class="no">Back</button>' : ""}<button type="button" class="yes">${last ? "I have read this and agree" : "Next"}</button></div>`;
    d.querySelector(".no")?.addEventListener("click", () => { i--; paint(); }); d.querySelector(".yes").onclick = () => { if (!last) { i++; paint(); d.querySelector(".yes").focus(); return; } put(KEY(me.uid), WELCOME); any(); setWelcome(WELCOME).catch(() => {}); d.close(); d.remove(); };
    d.querySelector("[data-ask]")?.addEventListener("click", async e => { const r = await Notification.requestPermission(); e.target.textContent = r === "granted" ? "Allowed" : "Not allowed. You can change this later under Messages."; }); };
  paint(); document.body.append(d); d.showModal(); d.querySelector(".yes").focus();
}
