/* Learn one song: the words, the film inside JWT, its parts, and my own voice. A member may take a song of the service,
   any song of the list, or a song file from this device. Files stay on the device. */
import { esc, ico, sheet, say } from "./jwt-days.js";
import { PRAISE } from "./jwt-praise-data.js";
import { keyOf } from "./jwt-song-key.js";
const T = (en, sw) => window.JWTLang?.now === "sw" ? sw : en;
/* the film of a song: the link that was written with it, or the one JWT knows for this name */
export function filmOf(s) { const own = window.JWTTube?.idOf(s.link || ""); if (own) return own; const k = keyOf(s.title), L = PRAISE.filter(p => keyOf(p[0]) === k && p[4]); return (L.length > 1 && s.artist && L.find(p => String(s.artist).toLowerCase().includes(p[1].split(",")[0].toLowerCase())) || L[0])?.[4] || ""; }
const pc = () => !window.JWTAndroid && matchMedia("(hover:hover) and (pointer:fine)").matches;
/* a file goes to Music Studio, which opens it and shows Parts */
export function file() { const f = document.createElement("input"); f.type = "file"; f.accept = "audio/*,video/mp4,.mp3,.m4a,.wav,.ogg,.opus,.aac,.flac,.amr"; f.onchange = async () => { const o = f.files[0]; if (!o) return; try { await window.JWTOffline.drop.add(o); location.href = "music-director/music-studio.html#drop"; } catch { say(T("This device has no room to keep the file.", "Kifaa hiki hakina nafasi ya kuhifadhi faili."), true); } }; f.click(); }
export function learn(s, know) {
  const id = filmOf(s), out = "https://www.youtube.com/results?search_query=" + encodeURIComponent([s.title, s.artist].filter(Boolean).join(" ")), row = (k, i, a, b) => `<li><button type="button" data-l="${k}">${ico(i)}<span><b>${a}</b><small>${b}</small></span></button></li>`;
  const d = sheet(s.title, `${s.key || s.part ? `<p class="t-hint" style="margin-top:0">${esc([s.part, s.key && T("Key ", "Ufunguo ") + s.key].filter(Boolean).join(", "))}</p>` : ""}<ul class="ln">
    ${s.lyrics ? row("read", "type", T("Read the words", "Soma maneno"), T("Large words and chords, in your key", "Maneno makubwa na kodi, kwa ufunguo wako")) : ""}
    ${id ? row("film", "play", T("Watch and listen", "Tazama na sikiliza"), T("Plays here in JWT. Slower, or one part again and again", "Inacheza hapa JWT. Polepole, au sehemu moja tena na tena")) : `<li><a href="${esc(out)}" target="_blank" rel="noopener" data-leave>${ico("search")}<span><b>${T("Look for it on YouTube", "Itafute YouTube")}</b><small>${T("JWT does not know the film of this song yet, so this opens YouTube", "JWT bado haijui filamu ya wimbo huu, hivyo hii inafungua YouTube")}</small></span></a></li>`}
    ${row("parts", "layers", T("Learn the parts from a song file", "Jifunze sehemu kutoka faili la wimbo"), pc() ? T("Choose the file on this computer. Parts separates voices, drums, bass and the rest", "Chagua faili kwenye kompyuta hii. Parts inatenganisha sauti, ngoma, besi na vingine") : T("Choose the file on this phone. Slow it, repeat a part, make the voices softer or stronger", "Chagua faili kwenye simu hii. Punguza kasi, rudia sehemu, fanya sauti ziwe ndogo au kubwa"))}
    ${row("voice", "mic", T("Record my own voice", "Rekodi sauti yangu"), T("Practise and hear yourself. It stays with you", "Fanya mazoezi na ujisikilize. Inabaki kwako"))}
    ${row("range", "pitch", T("Practise soprano, alto, tenor or bass", "Zoezi la soprano, alto, tena au besi"), T("Harmony and pitch exercises, without internet", "Mazoezi ya sauti, bila intaneti"))}
  </ul><p class="t-hint">${T("A film cannot be separated into parts. For that JWT needs the song as a file, such as an MP3. All except the film works without internet.", "Filamu haiwezi kutenganishwa. Kwa hilo JWT inahitaji wimbo kama faili, kama MP3. Yote isipokuwa filamu yanafanya kazi bila intaneti.")}${pc() ? " " + T("Parts downloads its tool once, the first time.", "Parts inapakua zana yake mara moja tu, mara ya kwanza.") : ""}</p>`);
  d.classList.add("ln-sheet"); d.querySelector(".ln").onclick = e => { const k = e.target.closest("[data-l]")?.dataset.l; if (!k) return; if (k === "parts") return file(); d.close(); setTimeout(() => { if (k === "read") window.JWTRead?.open(s, know || null); if (k === "film") window.JWTTube?.open(id, s.title); if (k === "voice") location.href = "personal-rehearsal.html"; if (k === "range") location.href = "music-director/music-studio.html#practice"; }, 80); };
  return d;
}
