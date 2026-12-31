/* About JWT Hub: a quiet page to read, in English or Kiswahili. The words come from jwt-about-text.js. */
import { PARTS as TEXT } from "./jwt-about-text.js";
import { who } from "./jwt-who.js";
const PARTS = [...TEXT, { k: "app", en: ["Version, and who built it", await who(false)], sw: ["Toleo, na aliyeijenga", await who(true)] }];
const $ = i => document.getElementById(i), SAY = { en: ["About JWT Hub", "Who we are, the rules of the team, and how we keep your details.", "Last changed: 28 December 2026"], sw: ["Kuhusu JWT Hub", "Sisi ni nani, kanuni za timu, na jinsi tunavyotunza taarifa zako.", "Ilibadilishwa mwisho: 28 Desemba 2026"] };
let l = window.JWTLang?.now === "sw" ? "sw" : "en", open = PARTS.some(p => p.k === location.hash.slice(1).split("-")[0]) ? location.hash.slice(1).split("-")[0] : "what";
const wide = matchMedia("(min-width:1000px)"); wide.addEventListener("change", () => paint());
function paint() { const [h, s, d] = SAY[l]; $("paper").lang = l; $("h").textContent = h; $("s").textContent = s; $("d").textContent = d; document.querySelectorAll("[data-read]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.read === l)));
  $("paper").classList.toggle("ab-wide", wide.matches);
  /* on a computer the parts stand on the left and the open one is read beside them */
  if (wide.matches) { const o = PARTS.find(p => p.k === open) || PARTS[0]; $("parts").innerHTML = `<nav aria-label="${h}">${PARTS.map(p => `<button type="button" data-k="${p.k}" aria-pressed="${p === o}">${p[l][0]}</button>`).join("")}</nav><section><h2>${o[l][0]}</h2>${o[l][1]}</section>`; return; }
  $("parts").innerHTML = PARTS.map(p => `<details name="about" data-k="${p.k}"${p.k === open ? " open" : ""}><summary>${p[l][0]}</summary><div>${p[l][1]}</div></details>`).join(""); }
document.querySelector(".ab-lang").onclick = e => { const b = e.target.closest("[data-read]"); if (b) { l = b.dataset.read; paint(); } };
$("parts").addEventListener("click", e => { const b = e.target.closest("nav [data-k]"); if (b) { open = b.dataset.k; history.replaceState(history.state, "", "#" + open); paint(); } });
$("parts").addEventListener("toggle", e => { const t = e.target; if (t.dataset.k && t.open && t.dataset.k !== open) { open = t.dataset.k; $("parts").querySelectorAll("details[data-k]").forEach(x => { if (x !== t) x.open = false; }); history.replaceState(history.state, "", "#" + open); if (t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: "start" }); } }, true);
addEventListener("hashchange", () => { const k = location.hash.slice(1).split("-")[0]; if (PARTS.some(p => p.k === k)) { open = k; paint(); } });
let known = null; try { known = localStorage.getItem("jwt_me"); } catch {} $("join").hidden = !!known; paint();
