/* A whole programme pasted as text becomes a service: times, order, songs, keys, chords, words and cues, each in its place.
   It works on the device without internet. It never invents: what it cannot place is handed back to the Music Director. */
const A = () => globalThis.JWTArranger, flat = s => String(s || "").replace(/♯/g, "#").replace(/♭/g, "b"), tidy = s => String(s || "").replace(/\s+/g, " ").trim(), low = s => tidy(s).toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim(), id = () => Math.random().toString(36).slice(2, 9);
const DASH = /^[—–\-_.\s]*$/, KEY = /^([A-G])\s?(#|b)?\s?(m|min|minor|maj|major)?$/, isKey = s => KEY.test(flat(tidy(s))), key = s => { const m = KEY.exec(flat(tidy(s))); return m ? m[1] + (m[2] || "") + (/^m(in|inor)?$/.test(m[3] || "") ? "m" : "") : ""; };
/* "[Name]" in a form that was not filled in says nothing */
const EMPTY = /^(name|name\(s\)|names|vocalist name|vocalist|insert.*|type .*|day.*year|jina)$/i, bare = s => tidy(String(s || "").replace(/^[\s"“”*_]+|[\s"“”*_]+$/g, "").replace(/^\[(.*)\]$/, "$1")), val = s => { const b = bare(s); return DASH.test(b) || EMPTY.test(b) ? "" : b; };
const PART = [[/altar|surrender|response|madhabahu/i, "Altar call"], [/offer|tithe|sadaka|zaka|thanksgiving song/i, "Offering"], [/choir|special|ministration|kwaya/i, "Special song"], [/worship|kuabudu/i, "Worship"], [/praise|sifa/i, "Praise"], [/opening song/i, "Opening"]], partOf = s => (PART.find(([r]) => r.test(s)) || [])[1] || "";
const NOSONG = /instrumental|underscore|\bpad\b|ambient|groove|reprise|loop|muziki laini/i, SEGMENT = /warm ?up|prayer|maombi|praise|sifa|worship|kuabudu|choir|kwaya|special|announce|matangazo|welcome|karibu|tithe|offer|sadaka|zaka|sermon|word|mahubiri|neno|altar|madhabahu|benediction|baraka|blessing|dismissal|closing/i;

const nameCase = t => t.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, c => c.toUpperCase());
/* ---------- one song ---------- */
const chordsIn = l => { const L = [], re = /\S+/g; let m; while (m = re.exec(flat(l))) { const t = m[0].replace(/^[|(]+|[|),]+$/g, ""); if (!t || /^[-–%|/]+$/.test(t)) continue; if (!A().isChord(t)) return null; L.push({ n: t.slice(0, 14), p: m.index }); } return L.length ? L : null; };
const LONG = { I: "Intro", V: "Verse", C: "Chorus", CH: "Chorus", PC: "Pre-Chorus", B: "Bridge", BR: "Bridge", O: "Outro" };
const label = s => { const t = tidy(s.replace(/[()[\]:]+/g, " ")), m = /^(I|V|CH|C|PC|BR|B|O)\s?(\d)?$/.exec(t); if (m) return LONG[m[1]] + (m[2] ? " " + m[2] : ""); return t.toLowerCase().replace(/(^|[\s-])\p{L}/gu, c => c.toUpperCase()); };
function steps(map) { const S = []; map.split(/\s*(?:→|➔|->|>|,|;)\s*/).forEach(raw => { let t = tidy(raw), k = 1, c = ""; if (!t) return; t = t.replace(/[×x]\s?(\d)\b|\b(\d)\s?[×x]/i, (a, b, d) => { k = Math.min(8, +(b || d)); return ""; }).replace(/\(([^)]*)\)/g, (a, b) => { c = /^\d+$/.test(b) ? b + " bars" : b; return ""; }); const n = label(t); if (n) for (let i = 0; i < k; i++) S.push({ n: n.slice(0, 40), c }); }); return S; }
const near = (S, n) => S.find(s => s.n === n) || S.find(s => low(s.n) === low(n)) || S.find(s => low(n).split(" ").includes(low(s.n)) || !(/\d/.test(s.n) && /\d/.test(n)) && low(s.n).replace(/ \d+$/, "") === low(n).replace(/ \d+$/, "")) || null;
function song(lines, b) {
  const o = { by: "", title: "", part: "", key: "", bpm: 0, sig: "", lead: "", tin: "", cue: "", map: [], S: [], left: [], no: 0 }; if (b?.caps) { o.caps = true; o.title = nameCase(b.title); } let sec = null, wait = null; const open = (n, c = "") => { sec = { n: n.slice(0, 40), e: 60, l: "11111", c: c.slice(0, 200), o: {}, w: [], b: "" }; o.S.push(sec); wait = null; return sec; }, flush = () => { if (wait) { const c = wait; wait = null; (sec || open("Chords")).w.push({ t: "", c }); } };
  const meta = l => { let hit = false; l.split(/\s*[|•]\s*|\s{3,}/).forEach(b => { const m = /^\s*(key|ufunguo|tempo|bpm|kasi|time sig(?:nature)?|time|mapigo|lead(?: vocal| singer)?|kiongozi|song map|structure|order|mpangilio)\s*[:=]\s*(.+)$/i.exec(b); if (!m) return; hit = true; const k = m[1].toLowerCase(), v = m[2]; if (/key|ufunguo/.test(k)) o.key ||= key(v.replace(/\(.*/, "")); else if (/tempo|bpm|kasi/.test(k)) o.bpm ||= +(/\d{2,3}/.exec(v) || [0])[0]; else if (/^time|mapigo/.test(k)) o.sig ||= (/\d{1,2}\/\d{1,2}/.exec(v) || [""])[0]; else if (/lead|kiongozi/.test(k)) o.lead ||= val(v); else o.map = steps(v); }); return hit; };
  lines.forEach(raw => {
    let l = raw.replace(/\t/g, "    ").replace(/\s+$/, ""); const row = l.trim() && A().chartRow(l); if (row) l = row.row; const t = tidy(l); if (!t || DASH.test(t)) return; let m;
    if (m = /^(\d{1,2}\/\d{1,2})?[\s,–-]*(\d{2,3})\s*[cb]pm$/i.exec(t)) { if (m[1]) o.sig ||= m[1]; o.bpm ||= +m[2]; return; }
    if (m = /^\[?(?:repeat|rudia)\s+([^\]x×]{3,24}?)\]?\s*(?:[x×]\s*(\d))?$/i.exec(t)) { flush(); const x = near(o.S, label(m[1])); if (x) { for (let i = 0; i < Math.min(6, +(m[2] || 1)); i++) o.S.push({ ...x }); sec = null; return; } }
    if (sec && (m = /^\(([^()]{2,40})\)$/.exec(t)) && (sec.b || sec.w.length)) { sec.c = [sec.c, m[1]].filter(Boolean).join(". ").slice(0, 200); return; }
    if (o.caps && !o.S.length && !wait && !o.by.includes(t) && o.by.length < 80 && !row && !/[|:]/.test(t) && !A().heading(t) && t.split(" ").length < 9) { o.by = tidy(o.by + " " + t); return; }
    if (m = /^(?:song\s+)?(?:title|wimbo|jina la wimbo)\s*[:=]\s*(.+)$/i.exec(t)) { o.title = bare(m[1]); return; }
    if (m = /^(offertory|offering|altar call|sermon response|choir|special|opening)[^:]*:\s*(.+)$/i.exec(t)) { if (!o.title) { o.title = bare(m[2]); o.part ||= partOf(m[1]); return; } }
    if (m = /^segment\s*[:=]\s*([^|]*)(?:\|\s*(.*))?$/i.exec(t)) { o.part ||= partOf(m[1].replace(/praise (&|and) worship/i, "")); m = /transition in\s*[:=]\s*(.+)$/i.exec(m[2] || ""); if (m) o.tin = val(m[1]); return; }
    if (m = /^(?:transition in|how it starts|start)\s*[:=]\s*(.+)$/i.exec(t)) { o.tin = val(m[1]); return; }
    if (m = /^(?:[•*-]\s*)?(?:md\b[^:]*|transition(?: cue| out)?[^:]*|flow note|cue|maelekezo)\s*:\s*(.+)$/i.exec(t)) { o.cue = tidy([o.cue, m[1]].filter(Boolean).join(" ")); return; }
    if (m = /^song map\s*[:=]\s*(.+)$/i.exec(t)) { o.map = steps(m[1]); return; }
    if (m = /^chord loop\s*(?:\(([^)]*)\))?\s*[:=]\s*(.+)$/i.exec(t)) { flush(); open(label((m[1] || "Verse and chorus").replace(/&/g, "and"))).b = bars(m[2]); return; }
    if (/[:=]/.test(t) && meta(t)) return;
    if (m = /^\[([^\]]{1,40})\]\s*(?:\((.*)\)|[-–:]\s*(.*))?$/.exec(t)) { const h = A().heading("[" + m[1] + "]"); if (h || !/ .* .* /.test(m[1]) && !A().isChord(flat(m[1]))) { flush(); open(label(m[1]), m[2] || m[3] || ""); return; } }
    else { const h = A().heading(t); if (h && t.length < 40 && (!h.rest || !chordsIn(h.rest))) { flush(); open(label(h.name), h.rest); return; } }
    if (/\|/.test(t) && chordsIn(t.replace(/\(?[x×]\s?\d\)?/gi, " "))) { flush(); const b = bars(t); (sec || open("Intro")).b = [sec.b, b].filter(Boolean).join(" | ").slice(0, 600); return; }
    const c = chordsIn(l); if (c) { flush(); wait = c; return; }
    const s = sec || open("Verse 1"), i = A().splitInline(l); let w = i.chords.length ? { t: i.text, c: i.chords.map(x => ({ n: x.name, p: x.pos })) } : { t: l.replace(/^\s*\[(.*)\]\s*$/, "$1"), c: wait || [] }; if (/^type .* here$/i.test(tidy(w.t))) w = { ...w, t: "" }; w.t = w.t.slice(0, 220); s.w.push(w); wait = null;
  }); flush();
  if (row0(o)) o.guess = true;
  /* the road of the song: the parts stand in the order that was written, as often as they are played */
  let S = o.S; if (o.map.length > 1) { const used = new Set(); S = o.map.map(p => { const x = near(o.S, p.n); if (x) { used.add(x); return { ...x, n: p.n.replace(/^(Soft|Final|Last|Piano|Full) /, "").trim() === x.n ? p.n : x.n, c: [x.c, p.c].filter(Boolean).join(". ").slice(0, 200) }; } const v = /^Verse \d+$/.test(p.n) && o.S.find(s => /^Verse/.test(s.n) && s.w.some(w => w.c.length)); return { n: p.n, e: 60, l: "11111", c: p.c, o: {}, w: v ? v.w.map(w => ({ t: "", c: w.c })) : [], b: v ? v.b : "" }; }); o.S.forEach(x => { if (!used.has(x)) S.push(x); }); }
  o.arr = S.length ? { key: (o.key || "G").replace(/m$/, ""), minor: /m$/.test(o.key), bpm: o.bpm, feel: "", sections: S.slice(0, 30) } : null; return o;
}
/* no key was written: the first chord is the best guess, and it is said */
const row0 = o => { if (o.key) return false; const s = o.S.find(s => s.b || s.w.some(w => w.c.length)), c = s && (s.b ? s.b.split(/[ |]+/)[0] : s.w.find(w => w.c.length).c[0].n), m = /^([A-G][#b]?)(m(?!aj))?/.exec(c || ""); if (!m) return false; o.key = m[1] + (m[2] || ""); return true; };
const bars = t => { let k = 1; const b = flat(t).replace(/\(?\s*(?:[x×]\s?(\d)|(\d)\s?[x×])\s*\)?/gi, (a, x, y) => { k = Math.min(4, +(x || y)); return " "; }).split("|").map(tidy).filter(x => x && x.split(" ").every(c => A().isChord(c) || c === "%")); return Array(k).fill(b).flat().join(" | ").slice(0, 600); };

/* ---------- the run sheet ---------- */
const TIME = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i, clock = s => { const m = TIME.exec(tidy(s)); if (!m) return ""; let h = +m[1]; if (/pm/i.test(m[3] || "") && h < 12) h += 12; return h < 24 && +m[2] < 60 ? String(h).padStart(2, "0") + ":" + m[2] : ""; }, DUR = /^(\d{1,3})\s*(?:m|min|mins|minutes|dk|dakika)\.?$/i;
function row(raw, st) {
  let cells = /\t/.test(raw) ? raw.split("\t") : /\S\s{3,}\S/.test(raw.trim()) ? raw.trim().split(/\s{3,}/) : /\s\|\s/.test(raw) ? raw.split("|") : raw.trim().split(/\s+[-–—]\s+|,\s+/); cells = cells.map(tidy).filter(Boolean);
  const lead0 = /^(\d{1,2}[:.]\d{2}(?:\s*[ap]m)?)\s+(.*)$/i.exec(cells[0] || ""); if (lead0 && clock(lead0[1])) cells.splice(0, 1, lead0[1], lead0[2]);
  const r = { time: "", mins: 0, key: "", bpm: 0, page: 0, txt: [], after: [] }; let past = false;
  cells.forEach(c => { let m; if (!r.time && !past && clock(c)) return void (r.time = clock(c)); if (!r.mins && (m = DUR.exec(c))) return void (r.mins = +m[1]); if (m = /^p(?:age|g)?\.?\s*(\d{1,2})$/i.exec(c)) { r.page = +m[1]; past = true; return; } if (m = /^(?:key|ufunguo)\b\s*[:=]?\s*([A-G].{0,8})$/i.exec(c)) c = m[1]; if (!r.key && isKey(c) && (r.txt.length || past)) { r.key = key(c); past = true; return; } if (!r.bpm && (m = /^(\d{2,3})(?:\s*bpm)?$/i.exec(c)) && +m[1] >= 40) { r.bpm = +m[1]; past = true; return; } if (DASH.test(c)) { if (r.txt.length >= 2) past = true; return; } (past ? r.after : r.txt).push(c); });
  if (r.time) st.time = r.time; if (!r.txt.length) return r.time && cells.length === 1 ? { only: true } : null; return r;
}

/* "saa 3 asubuhi" is 09:00 */
const HOURS = { moja: 1, mbili: 2, tatu: 3, nne: 4, tano: 5, sita: 6, saba: 7, nane: 8, tisa: 9, kumi: 10 }, saa = t => t.replace(/\bsaa\s+(\d{1,2}|moja|mbili|tatu|nne|tano|sita|saba|nane|tisa|kumi)(?:[:.](\d{2}))?(?:\s+(na nusu|na robo|kasorobo))?(?:\s+(alfajiri|asubuhi|mchana|jioni|usiku))?/gi, (a, h, m, q, d) => { let x = (HOURS[h.toLowerCase()] || +h) + (/usiku|jioni/i.test(d || "") ? 18 : 6), y = +(m || (/nusu/i.test(q || "") ? 30 : /na robo/i.test(q || "") ? 15 : 0)); if (/kasorobo/i.test(q || "")) { x--; y = 45; } return String((x + 24) % 24).padStart(2, "0") + ":" + String(y).padStart(2, "0"); });
export function read(text) {
  const L = saa(String(text || "")).replace(/\r/g, "").split("\n"), out = { theme: "", start: "", md: "", leaders: [], band: {}, items: [], left: [] }; let m, blocks = [], cur = null, head = [];
  /* where a song page begins */
  const CAPS = i => { const t = tidy(L[i]); if (t.length < 3 || t.length > 60 || !/\p{Lu}{2}/u.test(t) || /\p{Ll}/u.test(t) || /[:|\t]|^\d|^\[|^page\b|run sheet|programme|program\b/i.test(t) || /^(repeat|rudia)\b/i.test(t) || A().heading(t) || A().chartRow(L[i]) || i && tidy(L[i - 1]) && !/^page\b/i.test(tidy(L[i - 1]))) return false; for (let j = i + 1, n = 0; j < L.length && n < 5; j++) { const x = tidy(L[j]); if (!x) continue; n++; if (/^\s*[a-z ]+\s*[:=]/i.test(x) && !A().heading(x)) return false; if (A().heading(x) || A().chartRow(L[j]) || /\d\s*[cb]pm$/i.test(x)) return true; } return false; };
  const START = /^\s*(?:(?:song\s+)?title|wimbo|jina la wimbo)\s*[:=]|^\s*(?:offertory|altar call|sermon response|choir|special)[^:|]*\bsong\b[^:]*:|^\s*altar call\s*\/[^:]*:/i, PAGE = /^\s*page\s+\d+\s*[:.—-]?\s*(.*)$/i; let page = "";
  L.forEach((l, i) => { if (m = PAGE.exec(l)) { page = m[1]; cur = null; if (/run sheet|service flow|ratiba/i.test(page)) page = ""; return; } const caps = CAPS(i); if (START.test(l) || caps) { cur = { page, caps: caps && !START.test(l), lines: [] }; const back = []; while (head.length && /^\s*(?:segment|transition in)\s*[:=]/i.test(head.at(-1))) back.unshift(head.pop()); cur.lines.push(...back); const prev = blocks.at(-1); if (!back.length && prev) while (prev.lines.length && /^\s*(?:segment|transition in)\s*[:=]/i.test(prev.lines.at(-1))) cur.lines.unshift(prev.lines.pop()); blocks.push(cur); } if (caps && cur.caps) { cur.title = tidy(l); const nx = tidy(L[i + 1]); if (/^\p{Lu}[\p{Lu}\s']{2,}$/u.test(nx) && !A().chartRow(nx) && !A().heading(nx)) { cur.title += " " + nx; L[i + 1] = ""; } return; } (cur ? cur.lines : head).push(l); });
  const songs = blocks.map(b => { const s = song(b.lines, b); if (m = /(\d+)\s*(?:of|kati ya)\s*\d+/i.exec(b.page)) s.no = +m[1]; s.part = partOf(b.page.replace(/quick.*$/i, "")) && !/offertory\s*&\s*altar/i.test(b.page) ? partOf(b.page) : s.part; return s; });
  /* the top, and the run sheet */
  const st = { time: "" }, rows = []; let seg = "", segMins = 0, first = "", clear = 0;
  head.forEach(l => {
    const t = tidy(l); if (!t || DASH.test(t)) return;
    if (/^time\b.*\b(segment|song|key)\b/i.test(t) || /^(sunday service|.*programmed? book)/i.test(t) && !/\d:\d/.test(t)) return;
    let hit = false; if (!/^\d/.test(t)) t.split(/\s*\|\s*/).forEach(b => { const x = /^(?:band lineup\s*[:=]\s*)?(date|tarehe|service theme|theme|mada|music director|md|worship leaders?(?:\(s\))?|viongozi|keys|kinanda|(?:lead |rhythm )?guitar|gitaa|bass|besi|drums|ngoma|sax\/brass|sax|brass|starts?(?: at)?)\s*[:=]\s*(.*)$/i.exec(b); if (!x) return; hit = true; const k = x[1].toLowerCase(), v = val(x[2]); if (!v) return; if (/theme|mada/.test(k)) out.theme = v.slice(0, 80); else if (/director|^md$/.test(k)) out.md = v.slice(0, 60); else if (/leader|viongozi/.test(k)) out.leaders = v.split(/,|&| and /).map(tidy).filter(Boolean); else if (/start/.test(k)) out.start = clock(v); else if (!/date|tarehe/.test(k)) out.band[/key|kinanda/.test(k) ? "k" : /guitar|gitaa/.test(k) ? "g" : /bass|besi/.test(k) ? "b" : /drum|ngoma/.test(k) ? "d" : "s"] = v.slice(0, 60); }); if (hit) return;
    const r = row(l, st); if (r?.only) { first ||= st.time; return; } if (!r) { out.left.push(t); return; } first ||= r.time;
    let [a, b, c] = r.txt; const num = s => /^\(?\d{1,2}[.)]\s*/.test(s || ""), strip = s => bare(String(s || "").replace(/^\(?\d{1,2}[.)]\s*/, ""));
    const begins = r.mins || r.time || !num(a) && r.txt.length > 1 && SEGMENT.test(a) || !num(a) && !r.key && !r.bpm && SEGMENT.test(a); let name = "", lead = "", el = "";
    if (begins) { seg = tidy(a); segMins = r.mins; el = b || ""; lead = c || ""; } else { el = a; lead = b || ""; }
    const isSong = num(el) || !NOSONG.test(el) && !!partOf(seg) && !!el && !/prayer|maombi|announce/i.test(seg); name = strip(el);
    if (!begins && !isSong && !seg) { out.left.push(t); return; } if (begins && !el && partOf(seg) && !r.mins && !r.time) return;
    if (r.time || r.mins || r.key || r.bpm || num(a) || num(b)) clear++; if (!r.time && !r.mins && begins && t.length < 26) clear += .5; rows.push({ song: isSong, seg, begins: !!begins, mins: begins ? r.mins : 0, title: isSong ? name : seg, el: isSong ? "" : name, lead: val(lead), key: r.key, bpm: r.bpm, cue: r.after.map(val).filter(Boolean).join(". "), part: isSong ? partOf(seg) || "Worship" : "", time: r.time || (begins ? st.time : "") });
  });
  out.start ||= first;
  out.clear = rows.length ? clear / rows.length : songs.length ? 1 : 0; return build(out, rows, songs);
}
function build(out, rows, songs) {
  /* minutes that are not written are counted from one time to the next */
  const T = s => { const x = /^(\d+):(\d+)$/.exec(s || ""); return x ? +x[1] * 60 + +x[2] : null; }, B = rows.filter(r => r.begins); B.forEach((r, i) => { const n = B[i + 1]; if (!r.mins && T(r.time) !== null && n && T(n.time) > T(r.time)) r.mins = T(n.time) - T(r.time); });
  /* a heading such as "Praise, 09:05" gives its minutes to the songs under it */
  for (let i = rows.length - 2; i >= 0; i--) { const h = rows[i], n = rows[i + 1]; if (!h.song && !h.el && partOf(h.seg) && n.song && n.seg === h.seg && !n.begins) { n.mins = h.mins; n.begins = true; rows.splice(i, 1); } }
  /* the pages of the songs meet their rows: by name, or by their place in praise and worship */
  const free = new Set(songs), take = r => { const k = low(r.title), n = rows.filter(x => x.song && x.part === r.part).indexOf(r) + 1, s = [...free].find(s => s.title && low(s.title) === k) || [...free].find(s => s.part === r.part && s.no === n) || [...free].find(s => s.part === r.part && !s.no && (!s.title || EMPTY.test(s.title))); if (s) free.delete(s); return s; };
  const mk = (r, s) => { const title = tidy(r?.title && !EMPTY.test(r.title) ? r.title : s?.title || r?.title || "Song").slice(0, 120), k = s?.key || r?.key || ""; return { id: id(), kind: "song", key: "", songId: "", title, part: r?.part || s?.part || "Worship", sing: (r?.key || k).slice(0, 6), bpm: r?.bpm || s?.bpm || 0, sig: s?.sig || "", lead: (r?.lead || s?.lead || "").slice(0, 80), tin: [s?.tin, s?.cue ? r?.cue : ""].filter(Boolean).join(". ").slice(0, 240), cue: (s?.cue || r?.cue || "").slice(0, 240), mins: 0, ...(s?.by ? { by: s.by.slice(0, 120) } : {}), ...(s?.guess ? { guess: true } : {}), ...(s?.arr ? { arr: s.arr, from: "paste" } : {}) }; };
  const share = []; rows.forEach(r => { if (r.song) { const x = mk(r, take(r)); if (r.begins || !share.length || share.at(-1).seg !== r.seg) share.push({ seg: r.seg, mins: r.mins, L: [] }); share.at(-1).L.push(x); out.items.push(x); } else { const again = /reprise|again/i.test(r.el + " " + r.title), pad = /pad|underscore|soft|ambient/i.test(r.el); out.items.push({ id: id(), kind: "item", title: r.title.slice(0, 60), note: "", media: "", mins: r.mins, el: r.el.slice(0, 80), lead: r.lead.slice(0, 80), sing: r.key, bpm: r.bpm || "", cue: r.cue.slice(0, 240), ...(again ? { from: "praise" } : pad && !r.key ? { from: "next" } : {}) }); } });
  share.forEach(g => g.L.forEach((x, i) => { x.mins = Math.floor(g.mins / g.L.length) + (i < g.mins % g.L.length ? 1 : 0); }));
  [...free].filter(s => s.title || s.arr).forEach(s => out.items.push(mk(null, s))); out.sheet = rows.length > 0; out.pages = songs.length; out.songs = out.items.filter(x => x.kind === "song").length; return out;
}
/* The assistant only says which line belongs where. Words, chords and cues are taken from the text itself, and what is not in the text is thrown away. */
export function fromPlan(text, p) {
  const L = String(text || "").replace(/\r/g, "").split("\n"), has = low(text), W = new Set(has.split(" ")), said = s => { const w = low(s).split(" ").filter(Boolean); return w.length > 0 && w.every(x => W.has(x)); }, own = s => said(s) ? tidy(s) : "", out = { theme: own(p.theme).slice(0, 80), start: clock(p.start || ""), md: own(p.md).slice(0, 60), leaders: [], band: {}, items: [], left: [] }, rows = [], songs = []; let seg = "";
  for (const [k, v] of Object.entries(p.band || {})) if ("kgbds".includes(k) && own(v)) out.band[k] = own(v).slice(0, 60);
  (p.rows || []).slice(0, 60).forEach(r => {
    const isSong = r.kind === "song", title = tidy(r.title); if (!title || isSong && !said(title)) return void (title && out.left.push(title)); const part = ["Opening", "Praise", "Worship", "Special song", "Offering", "Altar call"].includes(r.part) ? r.part : "Worship", name = isSong ? part : title, k = isKey(r.key) && new RegExp("(^|[^A-Za-z])" + flat(tidy(r.key)).replace(/[#+]/g, "\\$&") + "(?![a-z#])", "i").test(flat(text)) ? key(r.key) : "", bpm = +r.bpm || 0;
    const x = { song: isSong, seg: name, begins: !isSong || name !== seg || !!clock(r.time), mins: Math.max(0, Math.min(180, Math.round(+r.mins || 0))), title, el: isSong ? "" : own(r.music), lead: own(r.lead), key: k, bpm: bpm >= 40 && bpm <= 260 && has.includes(String(bpm)) ? bpm : 0, cue: own(r.cue), part: isSong ? part : "", time: clock(r.time || "") }; seg = name; rows.push(x);
    const a = +r.from, b = +r.to; if (isSong && a > 0 && b >= a && a <= L.length && b - a < 120) { const s = song(L.slice(a - 1, b).filter(l => low(l) !== low(title))); s.title = title; s.part = part; s.no = 0; if (s.arr) s.arr.sections = s.arr.sections.filter(q => q.w.some(w => tidy(w.t) || w.c.length) || q.b); if (s.arr && !s.arr.sections.length) s.arr = null; songs.push(s); }
  });
  (p.left || []).forEach(n => { const l = tidy(L[+n - 1]); if (l) out.left.push(l); }); out.start ||= rows.find(r => r.time)?.time || ""; return build(out, rows, songs);
}
/* the text with a number on every line, for the assistant */
export const numbered = t => String(t || "").replace(/\r/g, "").split("\n").map((l, i) => i + 1 + "\t" + l).join("\n");
/* a loose message can be a programme too: several parts of a service, with times, keys or songs beside them */
const KINDS = [/\b(prayer|maombi|sala)\b/i, /\b(praise|sifa)\b/i, /\b(worship|kuabudu|ibada)\b/i, /\b(sermon|preach\w*|mahubiri|mhubiri|neno la mungu|message by)\b/i, /\b(offering|tithes?|sadaka|zaka)\b/i, /\b(announcements?|matangazo)\b/i, /\b(altar call|madhabahu|benediction|baraka ya mwisho|closing|kufunga)\b/i, /\b(choir|kwaya|special song)\b/i];
export const likely = t => { const s = String(t || ""), k = KINDS.filter(r => r.test(s)).length, m = (s.match(/\b(key|ufunguo|bpm|dakika|minutes|mins?|nyimbo|songs?|wimbo)\b|\b\d{1,2}[:.]\d{2}\b|\bsaa\s+\w+/gi) || []).length; return s.length > 60 && (k >= 3 && m >= 2 || k >= 5); };
/* does the reading leave too much open? Then the assistant is asked, when there is internet */
export const weak = (g, t) => !g.items.length || !g.songs || g.clear < .6 || g.left.length > 2 || !g.sheet && !(g.pages > 0 && g.items.every(x => x.arr)) || g.items.length < 3 && likely(t);
/* is this one song, or a whole programme? */
export const whole = t => { try { const r = read(t); return r.songs > 1 && (r.sheet || (String(t).match(/^\s*(?:title|wimbo)\s*[:=]/gim) || []).length > 1 || r.pages > 1); } catch { return false; } };
