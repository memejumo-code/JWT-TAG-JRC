/* I will be there, or I cannot. One place for all pages that ask it.
   An answer that was given stands. It is not changed by a touch on the other button: the person opens Change my answer,
   and whoever cannot come says why in a few words, so the teachers can choose another person in time. */
import { esc, sheet } from "./jwt-days.js";
const T = (en, sw) => window.JWTLang?.now === "sw" ? sw : en;
export const WHY = () => [T("I am not well", "Siko vizuri"), T("Work", "Kazi"), T("Travel", "Safari"), T("Family", "Familia"), T("An emergency", "Dharura")];
export const LEAST = 3;
/* gives the reason, or null when the window was closed without one */
export const reason = (head, small = "") => new Promise(ok => {
  let said = null; const s = sheet(head, `<p>${esc(small || T("Say why in a few words. Only the teachers and leaders read it.", "Sema sababu kwa maneno machache. Walimu na viongozi tu wanaisoma."))}</p><div class="t-row cm-why">${WHY().map(w => `<button type="button" data-w="${esc(w)}" aria-pressed="false">${esc(w)}</button>`).join("")}</div><label>${T("The reason", "Sababu")}<input name="n" maxlength="120" required minlength="${LEAST}" autocomplete="off"></label><p class="t-hint" role="alert"></p>`, `<button type="submit" class="primary">${T("Send", "Tuma")}</button>`), i = s.querySelector("input");
  s.querySelector(".cm-why").onclick = e => { const b = e.target.closest("[data-w]"); if (!b) return; i.value = b.dataset.w; s.querySelectorAll("[data-w]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); };
  s.querySelector("form").onsubmit = e => { const t = i.value.trim().replace(/\s+/g, " "); if (t.length < LEAST) { e.preventDefault(); s.querySelector("[role=alert]").textContent = T("Write a short reason first.", "Andika sababu fupi kwanza."); i.focus(); return; } said = t; };
  s.addEventListener("close", () => ok(said)); });
/* the way back: I can come after all */
const again = () => new Promise(ok => { let yes = false; const s = sheet(T("Can you come after all?", "Sasa unaweza kuja?"), `<p>${T("The teachers saw that you cannot. If another person was chosen, that person stays.", "Walimu waliona kuwa huwezi. Kama mtu mwingine amechaguliwa, huyo anabaki.")}</p>`, `<button type="submit" class="primary">${T("Yes, I can", "Ndiyo, naweza")}</button>`); s.querySelector("form").onsubmit = () => { yes = true; }; s.addEventListener("close", () => ok(yes)); });
/* the buttons. a is "yes", "no" or "" */
export const pair = (a, key, { yes = T("I will be there", "Nitakuwepo"), no = T("I cannot", "Sitaweza"), is = T("You will be there", "Utakuwepo"), isNot = T("You said: I cannot", "Umesema: sitaweza") } = {}, main = "") => a
  ? `<button type="button" class="${main}" disabled aria-pressed="true" data-is="${a}">${a === "yes" ? "\u2713 " + is : isNot}</button><button type="button" data-${key}="change">${T("Change my answer", "Badili jibu langu")}</button>`
  : `<button type="button" class="${main}" data-${key}="yes" aria-pressed="false">${yes}</button><button type="button" data-${key}="no" aria-pressed="false">${no}</button>`;
/* what a press means: { a, note } or null when nothing changes. now is the answer that stands */
export async function press(v, now, day = "") {
  const to = v === "change" ? now === "yes" ? "no" : "yes" : v; if (to === now) return null;
  if (to === "yes") return now === "no" && !await again() ? null : { a: "yes", note: "" };
  const n = await reason(T("You cannot come", "Huwezi kuja") + (day ? ", " + day : "")); return n === null ? null : { a: "no", note: n };
}
/* a person who leads cannot come: the teachers and the Music Director hear it, also when JWT is closed */
export const alarm = id => import("./jwt-push.js").then(p => p.ring("come", { id })).catch(() => {});
