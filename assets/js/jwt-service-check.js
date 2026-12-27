/* When a leader approves a service in the planner: songs that rest, and more than one repeated song */
import { db } from "../../firebase-config.js";
import { writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { ready } from "./jwt-help.js";
import { sheet, esc, save } from "./jwt-days.js";
import * as R from "./jwt-song-rules.js";
/* true when the service may be approved */
export async function ask(date, titles) {
  if (!date || !navigator.onLine || !await R.waitReady()) return true; const { rest, many } = R.look(titles, date), L = [...new Map([...rest, ...many].map(x => [x.t, x])).values()]; if (!L.length) return true;
  if (!document.querySelector('link[href*="jwt-teach.css"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("../css/jwt-teach.css", import.meta.url).href; document.head.append(l); await new Promise(f => { l.onload = l.onerror = f; }); }
  return new Promise(done => { const s = sheet("Repeated songs", `<p>${many.length ? `This service may have ${R.limitNow() === 1 ? "one song" : R.limitNow() + " songs"} that was used before.` : "These songs have not rested long enough."}</p><ul class="t-list">${L.map(x => `<li><div><b>${esc(x.t)}</b><small>${esc(R.words(x.c))}</small></div></li>`).join("")}</ul><label>To let them in, write why. The teachers see it.<textarea name="w" maxlength="300" rows="2" placeholder="For example: it is Easter"></textarea></label>`, '<button type="button" data-no>Go back and change the songs</button><button type="submit" class="primary">Let them in</button>'); let ok = false; s.querySelector("[data-no]").onclick = () => s.close(); s.addEventListener("close", () => done(ok));
    s.querySelector("form").onsubmit = async e => { e.preventDefault(); const w = s.querySelector("textarea").value.trim(), me = await ready; if (w.length < 5) return s.querySelector("textarea").focus(); const b = writeBatch(db); L.forEach(x => R.letIn(b, x.t, date, w, me)); await save(b.commit()); L.forEach(x => R.teachers(me, x.t, date, w)); ok = true; s.close(); }; });
}
/* writes that the songs were used. before: what was written the last time */
export async function wrote(date, titles, before) {
  const me = await ready; if (!me || !await R.waitReady()) return; const b = writeBatch(db); let n = 0;
  (before?.titles || []).filter(t => before.date !== date || !titles.includes(t)).forEach(t => { R.mark(b, t, before.date, me, true); n++; });
  if (date) titles.filter(t => before?.date !== date || !before.titles.includes(t)).forEach(t => { R.mark(b, t, date, me); n++; }); if (n) await save(b.commit());
}
