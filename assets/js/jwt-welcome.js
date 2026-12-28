/* The first start: what JWT Hub is, what it does now, the rules and privacy. Each person reads it once. */
import { ABOUT, WELCOME } from "./jwt-about-text.js";
import { root, setWelcome, getUse, sms } from "./jwt-notice.js";
const T = (e, s) => window.JWTLang?.now === "sw" ? s : e;
const HOME = ["index.html", "member-dashboard.html", "super-admin.html", "overseers.html", "music-director/studio.html"], here = location.href.split(/[?#]/)[0].slice(root.length) || "index.html", KEY = u => "jwt_welcome:" + u;
const any = () => { try { localStorage.setItem("jwt_welcome_any", "1"); } catch {} };
const get = k => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
export async function offer(db, me) {
  if (!HOME.includes(here) || get(KEY(me.uid)) >= WELCOME || document.querySelector("dialog[open]")) return;
  try { if (((await getUse()).welcome || 0) >= WELCOME) { any(); return put(KEY(me.uid), WELCOME); } } catch { if (!navigator.onLine) return; }
  show(me);
}
function show(me) {
  const canAsk = "Notification" in window && Notification.permission === "default" && !window.JWTAndroid, d = document.createElement("dialog"), P = [...ABOUT, { title: T("Messages", "Ujumbe"), html: `<p>${T("When there is a new song, a service or a rehearsal, a message drops from the top of JWT with a sound, like an SMS. All messages stay under the bell.", "Kukiwa na wimbo mpya, ibada au mazoezi, ujumbe unashuka juu ya JWT kwa sauti, kama SMS. Ujumbe wote unabaki kwenye kengele.")}</p>${canAsk ? `<p>${T("JWT can also tell you while it is open behind other windows.", "JWT inaweza kukuarifu pia ikiwa imefunguliwa nyuma ya madirisha mengine.")}</p><button type="button" data-ask>${T("Allow messages on this device", "Ruhusu ujumbe kwenye kifaa hiki")}</button>` : ""}<p>${T("You can read all this again on the first page of JWT, under More, About JWT Hub.", "Unaweza kusoma haya yote tena kwenye ukurasa wa kwanza wa JWT, chini ya Zaidi, Kuhusu JWT Hub.")}</p>` }]; let i = 0;
  d.className = "wel"; d.dataset.nohelp = ""; d.setAttribute("translate", "no"); d.setAttribute("aria-label", "Welcome to JWT Hub"); d.addEventListener("cancel", e => e.preventDefault());
  const paint = () => { const last = i === P.length - 1; d.innerHTML = `<div class="wel-top"><img src="${root}assets/icons/app/icon-192.png" alt=""><div><small>${i + 1} ${T("of", "kati ya")} ${P.length}</small><h2>${P[i].title}</h2></div></div><div class="wel-body" tabindex="0">${P[i].html}</div><div class="wel-dots">${P.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div class="wel-do">${i ? `<button type="button" class="no">${T("Back", "Rudi")}</button>` : ""}<button type="button" class="yes">${last ? T("I have read this and agree", "Nimesoma na nakubali") : T("Next", "Endelea")}</button></div>`;
    d.querySelector(".no")?.addEventListener("click", () => { i--; paint(); }); d.querySelector(".yes").onclick = () => { if (!last) { i++; paint(); d.querySelector(".yes").focus(); return; } put(KEY(me.uid), WELCOME); any(); setWelcome(WELCOME).catch(() => {}); d.close(); d.remove(); };
    d.querySelector("[data-ask]")?.addEventListener("click", async e => { const r = await Notification.requestPermission(); e.target.textContent = r === "granted" ? T("Allowed", "Imeruhusiwa") : T("Not allowed. You can change this later under Messages.", "Haijaruhusiwa. Unaweza kubadili baadaye kwenye Ujumbe."); }); };
  paint(); document.body.append(d); d.showModal(); d.querySelector(".yes").focus();
}
