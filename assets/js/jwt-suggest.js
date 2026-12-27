/* One window to suggest a song for a service, used by the Song Book and by My service */
import { sheet, say, esc, why } from "./jwt-days.js";
import * as R from "./jwt-song-rules.js";
const T = (en, sw) => window.JWTLang?.now === "sw" ? sw : en;
export function suggest(me, song, o = {}) {
  const fixed = o.date, L = R.days(o.planned || []), s = sheet(T("Suggest for a service", "Pendekeza kwa ibada"), `<div class="sg-song"><b>${esc(song.title)}</b><span>${esc([song.artist, song.key && T("Key ", "Ufunguo ") + song.key].filter(Boolean).join(", "))}</span></div>
   ${o.parts?.length > 1 ? `<label>${T("For which part?", "Kwa sehemu gani?")}<select name="part">${o.parts.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select></label>` : ""}
   ${fixed ? "" : `<label>${T("For which service?", "Kwa ibada gani?")}<select name="day"><option value="">${T("Any service, the leaders choose", "Ibada yoyote, viongozi watachagua")}</option>${L.map(d => `<option value="${d.date}">${esc(R.nice(d.date) + ", " + d.name)}</option>`).join("")}<option value="other">${T("Another date", "Tarehe nyingine")}</option></select></label><label data-other hidden>${T("Date", "Tarehe")}<input type="date" name="other"></label>`}
   <p class="sr-hint" role="status" hidden></p><button type="button" class="sg-free" hidden></button>
   <label><span data-why></span><textarea name="reason" maxlength="500" rows="3" placeholder="${T("For example: it fits the sermon about grace", "Mfano: unaendana na mahubiri ya neema")}"></textarea></label>`, `<button type="submit" class="primary" data-send></button>`), f = s.querySelector("form"), E = f.elements, h = s.querySelector(".sr-hint"), free = s.querySelector(".sg-free"), send = s.querySelector("[data-send]"); let c = null, done = false;
  const date = () => fixed || (E.day.value === "other" ? E.other.value : E.day.value);
  const draw = () => { if (!s.isConnected || done) return; const d = date(); if (!fixed) s.querySelector("[data-other]").hidden = E.day.value !== "other"; c = R.hint(h, song.title, d); const must = R.needsReason(c), stop = R.stops(c); s.querySelector("[data-why]").textContent = must ? T("Why this song? (must be filled in)", "Kwa nini wimbo huu? (lazima ujazwe)") : T("Why this song? (if you want)", "Kwa nini wimbo huu? (ukipenda)"); E.reason.required = must && !stop; send.textContent = c.same ? T("Already there", "Tayari upo") : stop ? T("Ask the Music Director", "Muombe Mkurugenzi wa Muziki") : T("Send", "Tuma"); send.disabled = !!c.same;
    const next = !fixed && stop && L.find(x => x.date > d && !R.stops(R.check(song.title, x.date))); free.hidden = !next; if (next) { free.textContent = T("Choose ", "Chagua ") + R.nice(next.date); free.onclick = () => { E.day.value = next.date; draw(); }; } };
  if (!fixed && o.want && L.some(d => d.date === o.want)) E.day.value = o.want;
  f.addEventListener("change", draw); R.watch(draw); draw();
  f.onsubmit = async e => { e.preventDefault(); send.disabled = true; try { const r = await R.bring(me, { ...song, reason: E.reason.value, serviceDate: date(), ...(o.dayId ? { dayId: o.dayId, part: E.part?.value || o.parts?.[0] || "" } : {}) });
      if (r.ask) { say(r.say, true); (r.ask === "date" ? E.day : E.reason)?.focus(); send.disabled = false; return; }
      done = true; s.close(); say(r.say, r.stopped); o.after?.(r); } catch (x) { send.disabled = false; say(why(x), true); } };
  return s;
}
