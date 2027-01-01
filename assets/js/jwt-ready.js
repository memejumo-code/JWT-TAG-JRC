/* Ready answers in place of writing. A box with data-ready="name" shows the answers of that name as buttons, and Something else for own words.
   The box itself stays on the page and holds the text, so the page that asks for it needs no change.
   data-fold: only the chosen answers are seen, the others come with one press. data-open: the place for own words is always there (reports). data-drop: a small box in a list, the answers come when it is touched. */
const T = (e, w) => window.JWTLang?.now === "sw" ? w : e;
const P = s => s.split("\n").map(l => l.split(" | "));
const ANY = `Comes to rehearsals | Anahudhuria mazoezi
Comes on time | Anafika kwa wakati
Practises at home | Anafanya mazoezi nyumbani
Humble and willing to learn | Mnyenyekevu na yuko tayari kujifunza`;
const SONG = `It fits the sermon | Unaendana na mahubiri
The team knows it well | Timu inaujua vizuri
The church sings along | Kanisa linaimba pamoja
It fits this part of the service | Unafaa kwa sehemu hii ya ibada
It is new and good to learn | Ni mpya na ni mzuri kujifunza`;
const SETS = {
  up2: P(`Learns songs quickly | Anajifunza nyimbo haraka
Keeps the tune | Anashika sauti vizuri
Keeps the time | Anashika mdundo vizuri
${ANY}`),
  up3: P(`Knows the songs well | Anazijua nyimbo vizuri
Keeps the tune and the time | Anashika sauti na mdundo vizuri
Helps others to learn | Anawasaidia wengine kujifunza
Can be trusted with a task | Anaaminika anapopewa kazi
${ANY}`),
  up4: P(`Has assisted well | Amesaidia vizuri
Leads with confidence | Anaongoza kwa ujasiri
Knows the order of the service | Anajua utaratibu wa ibada
Prays and prepares before the service | Anaomba na kujiandaa kabla ya ibada
The team follows this person | Timu inamfuata
${ANY}`),
  well: P(`Sings in tune | Anaimba kwa sauti sahihi
Keeps the time | Anashika mdundo vizuri
Learns songs quickly | Anajifunza nyimbo haraka
Listens to the others | Anawasikiliza wengine
Worships from the heart | Anaabudu kwa moyo
Comes on time | Anafika kwa wakati
Helps others | Anawasaidia wengine`),
  next: P(`Practise 10 minutes every day | Fanya mazoezi dakika 10 kila siku
Learn the words by heart | Jifunze maneno kwa kichwa
Work on breathing | Fanyia kazi pumzi
Keep the time with a metronome | Shika mdundo kwa metronome
Learn your own voice part | Jifunze sauti yako
Record yourself and listen | Jirekodi kisha sikiliza
Come on time | Fika kwa wakati`),
  comment: P(`Good work, keep going | Kazi nzuri, endelea
I can hear that you practised | Nasikia kuwa umefanya mazoezi
Sing it slower first | Imba polepole kwanza
Watch the tune | Angalia sauti
Watch the time | Angalia mdundo
Breathe before the long line | Vuta pumzi kabla ya mstari mrefu
Do it once more, please | Tafadhali rudia mara moja`),
  went: P(`It was easy | Ilikuwa rahisi
It went well, I need more time | Imeenda vizuri, nahitaji muda zaidi
The words were hard | Maneno yalikuwa magumu
The high notes were hard | Sauti za juu zilikuwa ngumu
The time was hard | Mdundo ulikuwa mgumu
I need help with it | Nahitaji msaada`),
  how: P(`Listen to the song three times first | Sikiliza wimbo mara tatu kwanza
Begin slowly, then at the real speed | Anza polepole, kisha kwa kasi yake
Learn the words by heart | Jifunze maneno kwa kichwa
Record yourself and listen | Jirekodi kisha sikiliza
Ten minutes every day | Dakika kumi kila siku`),
  song: P(SONG),
  again: P(`It fits the sermon | Unaendana na mahubiri
It is a special day | Ni siku maalum
The church asked for it | Kanisa limeuomba
There is no time to learn another | Hakuna muda wa kujifunza mwingine
The leader of the service asked for it | Kiongozi wa ibada ameuomba`),
  broken: P(`A cable is broken | Waya umeharibika
A microphone does not work | Maikrofoni haifanyi kazi
There is no sound | Hakuna sauti
The projector shows nothing | Projekta haionyeshi kitu
The computer is slow or stuck | Kompyuta ni nzito au imekwama
Batteries are finished | Betri zimeisha
Something is missing | Kuna kitu kinakosekana`),
  hear: P(`It whistles | Inapiga mluzi
It sounds muddy | Sauti ni nzito, haieleweki
The voice is too quiet | Sauti ya mwimbaji ni ndogo
Too loud | Sauti ni kubwa mno
Out of tune | Sauti haiko sawa
Out of time | Mdundo hauko sawa
Very good here | Hapa ni nzuri sana`),
  good: P(`The team came on time | Timu ilifika kwa wakati
The church sang along | Kanisa liliimba pamoja
The voices were together | Sauti zilikuwa pamoja
The change between songs was smooth | Kubadili nyimbo kulikuwa laini
The sound was clear | Sauti ilikuwa safi
The slides were on time | Slaidi zilikuja kwa wakati
The presence of God was felt | Uwepo wa Mungu ulionekana`),
  hard: P(`Few people at rehearsal | Watu wachache mazoezini
People come late | Watu wanachelewa
Instruments or cables are broken | Vyombo au nyaya zimeharibika
New songs need more time | Nyimbo mpya zinahitaji muda zaidi
We need more singers | Tunahitaji waimbaji zaidi
We need more musicians | Tunahitaji wapiga vyombo zaidi`),
  plan: P(`More rehearsals | Mazoezi zaidi
Learn new songs | Kujifunza nyimbo mpya
Train new leaders | Kufundisha viongozi wapya
Repair instruments and cables | Kutengeneza vyombo na nyaya
A day of prayer for the team | Siku ya maombi ya timu
Invite new members | Kualika wanachama wapya`),
  urgent: P(`The planner is ill | Mpangaji anaumwa
The planner is travelling | Mpangaji amesafiri
The planner does not answer | Mpangaji hajibu
The service is tomorrow | Ibada ni kesho`),
  costume: P(`Has a good eye for colours | Anajua kupanga rangi
Is well organised | Ni mpangaji mzuri
Did this before | Amefanya hii awali
Has time for it | Ana muda wa kazi hii`),
  talk: P(`Something personal | Jambo binafsi
My work in the team | Huduma yangu kwenye timu
Advice | Ushauri
A problem in the team | Tatizo kwenye timu
After the service | Baada ya ibada
By phone | Kwa simu`),
  fine: P(`Late for rehearsal | Kuchelewa mazoezini
Away without a word | Kutokuja bila taarifa
Not in uniform | Kutovaa sare
Phone during the service | Simu wakati wa ibada`),
  refuse: P(`I do not know this person | Simjui mtu huyu
Registered twice | Amejiandikisha mara mbili
Not from our church | Si wa kanisa letu
The name is not complete | Jina halijakamilika`),
  remove: P(`Left the team | Ameacha timu
Moved to another place | Amehamia sehemu nyingine
Has two accounts | Ana akaunti mbili
Has not come for a long time | Hajafika kwa muda mrefu`),
  pause: P(`Is travelling | Amesafiri
Asked for a rest | Ameomba kupumzika
Has not come for a long time | Hajafika kwa muda mrefu
The work was given to another | Kazi amepewa mwingine`),
  lock: P(`It is finished and correct | Umekamilika na ni sahihi
It is used in the next service | Unatumika ibada ijayo
A mistake must be corrected | Kuna kosa la kurekebisha
New words or chords | Maneno au kodi mpya`)
};
export const answers = k => (SETS[k] || []).map(([e, w]) => T(e, w));
/* the questions of JWT's own question box (jwt-ask.js) that have ready answers */
export const forQuestion = q => /registration be refused/i.test(q) ? answers("refuse") : /be removed\?/i.test(q) ? answers("remove") : /reason for (suspend|remov)/i.test(q) ? answers("pause") : /reason for (un)?locking/i.test(q) ? answers("lock") : [];

const make = (n, c = "") => { const e = document.createElement(n); e.className = c; return e; }, chip = t => { const b = make("button", "jr-b"); b.type = "button"; b.textContent = t; b.setAttribute("aria-pressed", "false"); return b; };
if (!document.getElementById("jrCss")) { const s = document.createElement("style"); s.id = "jrCss"; s.textContent = `.jr{display:block;margin:8px 0 14px;min-width:0}.jr .jr-l.jr-l{display:flex!important;flex-flow:row wrap!important;justify-content:flex-start;gap:7px;margin:0!important;padding:0!important}html body .jr.jr button.jr-b.jr-b{flex:none!important;max-width:100%;width:auto!important;min-width:0;min-height:44px;margin:0!important;padding:7px 12px!important;border-radius:22px!important;border:1px solid var(--line,#ffffff3d);background:var(--hover,#ffffff12);color:var(--ink,#f3efe4);opacity:1!important;filter:none!important;transition:none!important;font:600 14.5px/1.25 "JWT Text",Inter,system-ui,sans-serif;text-align:left;box-shadow:none}html body .jr.jr button.jr-b.jr-b[aria-pressed=true]{background:var(--gold,#e8c37b)!important;border-color:var(--gold,#e8c37b)!important;color:var(--on-gold,#10231d)!important}html body .jr.jr textarea{display:block;box-sizing:border-box;width:100%;min-height:62px;margin:10px 0 0!important}html body dialog.jwt-ask.jwt-ask{box-sizing:border-box;max-width:calc(100vw - 20px)}html body .jr.jr textarea[hidden]{display:none!important}html body .jr-box.jr-box{position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;max-height:1px!important;margin:0!important;padding:0!important;border:0!important;opacity:0!important;resize:none!important;pointer-events:none!important}.jr.fold .jr-b[aria-pressed=false]:not(.jr-m){display:none}.jr-hold{position:relative}.jr-no{margin:8px 0 0;font-weight:600;color:var(--gold,#e8c37b)}`; document.head.append(s); }

function dress(el) {
  if (el.__jr) return; el.__jr = 1; const L = answers(el.dataset.ready), E = SETS[el.dataset.ready]; if (!L.length) return;
  if ("drop" in el.dataset) { el.addEventListener("focus", () => { document.querySelectorAll(".jr[data-drop]").forEach(x => x.remove()); const b = make("div", "jr"), l = make("div", "jr-l"); b.dataset.drop = ""; l.append(...L.map(chip)); b.append(l); b.addEventListener("pointerdown", e => e.preventDefault()); b.onclick = e => { const t = e.target.closest("button"); e.stopPropagation(); if (!t) return; el.value = t.textContent; b.remove(); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); el.blur(); }; el.after(b); }); el.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== el) el.parentElement?.querySelector(".jr[data-drop]")?.remove(); }, 200)); return; }
  const open = "open" in el.dataset, SEP = open ? "\n" : "; ", box = make("div", "jr"), list = make("div", "jr-l"), B = L.map(chip), more = chip(T("Something else", "Sababu nyingine")), own = document.createElement("textarea"), hold = el.closest("label") || el, name = (hold.tagName === "LABEL" ? hold.textContent : document.querySelector(`label[for="${CSS.escape(el.id || "-")}"]`)?.textContent || "").trim();
  if (["well", "next", "how", "comment", "good", "hard", "plan", "went", "broken", "hear", "talk"].includes(el.dataset.ready)) more.textContent = T("Own words", "Maneno yangu");
  own.rows = 2; own.hidden = !open; own.placeholder = el.placeholder && open ? el.placeholder : T("Write it short", "Andika kwa ufupi"); own.setAttribute("aria-label", (name ? name + ", " : "") + more.textContent); if (el.maxLength > 0) own.maxLength = open ? el.maxLength : Math.min(el.maxLength, 160);
  box.setAttribute("role", "group"); if (name) box.setAttribute("aria-label", name); list.append(...B, ...(open ? [] : [more])); box.append(list, own);
  const top = Object.getPrototypeOf(el), V = Object.getOwnPropertyDescriptor(top, "value"), get = () => V.get.call(el);
  const paint = () => { const parts = get().split(SEP).map(x => x.trim()).filter(Boolean), mine = []; B.forEach(b => b.setAttribute("aria-pressed", "false")); parts.forEach(p => { const i = E.findIndex(x => x.includes(p)); if (i >= 0) B[i].setAttribute("aria-pressed", "true"); else mine.push(p); }); own.value = mine.join(SEP); if (!open) { own.hidden = !mine.length; more.setAttribute("aria-pressed", String(!!mine.length)); } };
  const tell = () => { const w = own.hidden ? "" : own.value.trim(); let v = [...B.filter(b => b.getAttribute("aria-pressed") === "true").map(b => b.textContent), ...(w ? [open ? w : w.replace(/;\s+/g, ", ")] : [])].join(SEP); if (el.maxLength > 0) v = v.slice(0, el.maxLength); V.set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
  /* the page may write into the box by itself, for example when it opens an older card */
  Object.defineProperty(el, "value", { configurable: true, get, set(v) { if (String(v ?? "") === get()) return; V.set.call(el, v); paint(); } });
  el.focus = () => own.hidden ? B[0].focus() : own.focus(); el.tabIndex = -1; el.classList.add("jr-box"); el.setAttribute("aria-hidden", "true"); el.autofocus = false; if (hold !== el) { hold.classList.add("jr-hold"); hold.addEventListener("click", e => e.preventDefault()); }
  const lock = () => { const r = el.readOnly || el.disabled; list.hidden = r; list.style.display = r ? "none" : ""; own.readOnly = r; if (r && open) own.hidden = false; }; lock(); new MutationObserver(lock).observe(el, { attributes: true, attributeFilter: ["readonly", "disabled"] });
  list.onclick = e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); if (b === more) { own.hidden = !on; if (on) own.focus(); } tell(); };
  own.oninput = e => { e.stopPropagation(); tell(); }; own.onchange = e => { e.stopPropagation(); el.dispatchEvent(new Event("change", { bubbles: true })); };
  /* sent without an answer: say it here, and do not open the keyboard */
  el.addEventListener("invalid", e => { e.preventDefault(); if (box.querySelector(".jr-no")) return; const p = make("p", "jr-no"); p.setAttribute("role", "alert"); p.textContent = T("Tap an answer first.", "Gusa jibu kwanza."); box.append(p); el.addEventListener("input", () => p.remove(), { once: true }); });
  if ("fold" in el.dataset) { box.classList.add("fold"); const m = chip(""); m.classList.add("jr-m"); m.removeAttribute("aria-pressed"); const word = () => { const f = box.classList.contains("fold"); m.textContent = f ? T("Choose answers", "Chagua majibu") : T("Close", "Funga"); m.setAttribute("aria-expanded", String(!f)); }; m.onclick = e => { e.stopPropagation(); box.classList.toggle("fold"); word(); }; word(); list.append(m); }
  paint(); hold.after(box);
}
const scan = n => { if (n.nodeType !== 1) return; if (n.matches("[data-ready]")) dress(n); n.querySelectorAll?.("[data-ready]").forEach(dress); };
if (!window.__jr) { window.__jr = 1; const go = () => { scan(document.body); new MutationObserver(M => M.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true }); }; document.body ? go() : addEventListener("DOMContentLoaded", go); }
