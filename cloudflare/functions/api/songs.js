/* New songs of the singers and choirs that JWT follows, and the videos of our church.
   YouTube gives every channel an open list of its newest videos. No key, no password and nothing of a member is sent to it.
   There is no clock here: when somebody opens JWT the next few channels are read, and once a week, on Saturday, the phones are told in one message.
   In the store PUSH: songs:who (whom JWT follows) and songs:state (what was found). */
import { seal, keys, pass, person, paper, place, No } from "./push.js";
const HOME = "https://jwthub.pages.dev", FROM = [HOME, "https://memejumo-code.github.io"], EVERY = 10 * 6e4, ONE = 6, PART = 14, DAY = 864e5, LEADS = ["admin", "music_director", "super_admin"];
export const FIRST = [["UCR_TGwcCrGHOPw6vzi0zX_Q", "Jerusalem Revival Center", 1], ["UCEA20tOZni9aAT9_Gn__8VA", "Paul Clement"], ["UCkY9zTwRozEKCjNXEMmW0AA", "Boaz Danken"], ["UCh364VO_hI6kCZN2usftePA", "Dr. Ipyana"], ["UCGGzoYwSt2D9wVh8GAt6WgA", "Zoravo"], ["UCxg8ZiqTQjsLY5KPgW7FjFQ", "John Lisu"], ["UC6CPg4QeO0XvS0si2gfC0Ww", "Eliya Mwantondo"], ["UCPMLZ3CqV_7H-gHSsNZBJsw", "Essence of Worship"], ["UCrPAClxG7WWDOxXMwESZ2sg", "Goodluck Msuya"], ["UCf7Gu5UIBYJFEp1Ep3JbSSA", "Rehema Simfukwe"], ["UCrnQVtU9zkV4yW76I9QfSUQ", "Elia Mtishibi"], ["UCW77ihvOTsqwp2VZyK33znQ", "Bella Kombo"], ["UC4LtK0aRfniTePUZXEQKAHg", "Henrick Mruma"], ["UCMcoM_5waiFEbTgUsKApPdQ", "Neema Gospel Choir"], ["UCPHgr5zfZppLjSePznmPQZA", "Joel Lwaga"], ["UCWP_CUUMUtTvlvSvoQzRpTQ", "Jastin Asifiwe"], ["UC7PtiOUjx0J3SZyz5P_41hA", "Evelyn Wanjiru"], ["UCBrob6mvtkRH7-yFDhiN0IA", "Agape Gospel Band"], ["UCOLmaomoXLwmJnWxG4MnBhA", "Nickson Kanyelele"], ["UCZpZk_vQLDt-kifMQEOlFuw", "Patrick Kubuya"], ["UCX_U_EkSwSfGsdiHOhE_IiQ", "Ambwene Mwasongwe"], ["UCql1-z1NHqg2QAsm44UNMGg", "Kestin Mbogo"], ["UCNqxdEXrFUKpYn5463gBvEQ", "AIC Chang'ombe Choir"], ["UCK4--4R4eAx-GkV875nec3Q", "Clara Minja"], ["UCn9mRGNo0CYj7nE6MepnWOQ", "Mercy Masika"], ["UCyVhAzjcFaJH7lxgiMQviGQ", "ROC Worshipperz"], ["UC78JXjOTWDLwIPsvIBCyiAA", "TAG Forest ya Kwanza"], ["UCbS405TjBrRSWTD6uEXDixA", "Christina Shusho"], ["UC681jwXtUgYwgYoYRET3Rbg", "Israel Mbonyi"], ["UCzOtOXRVhzKZU9XGDJ2Rteg", "Angel Benard"], ["UCM4WWibhYsRBjm6sRBBZN6A", "Takie Ndou"], ["UC0bkeBvIbMVsPOh3jBGRHoA", "Upendo Nkone"], ["UC4q12NoPNySbVqwpw4iO5Vg", "Hillsong Worship"], ["UCSf-NCzjwcnXErUBW_qeFvA", "Elevation Worship"]].map(([id, n, c]) => ({ id, n, on: 1, ...(c ? { c: 1 } : {}) }));
/* talks and covers are not new songs */
const TALK = /\b(interview|mahojiano|podcast|sermon|preach\w*|mahubiri|somo|trailer|teaser|coming soon|cover(ed)?|reaction|behind the scenes|bts|vlog|prayer|deliverance|maombi ya|testimony|ushuhuda|live ?stream|announcement|tangazo|promo|tutorial|karaoke|lesson)\b/i;
const clean = s => String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim().slice(0, 120), short = (s, n) => String(s || "").slice(0, n);
export const parse = xml => String(xml).split("<entry>").slice(1).map(e => ({ v: (e.match(/<yt:videoId>([\w-]{11})</) || [])[1], t: clean((e.match(/<title>([^<]*)</) || [])[1]), at: Date.parse((e.match(/<published>([^<]+)</) || [])[1]) })).filter(x => x.v && x.t && x.at);
const list = async p => { const r = await fetch("https://www.youtube.com/feeds/videos.xml?playlist_id=" + p, { signal: AbortSignal.timeout(7000), headers: { "User-Agent": "Mozilla/5.0 (compatible; JWT Hub)" } }); if (r.status === 404) return []; if (!r.ok) throw Error("feed " + r.status); return parse(await r.text()); };
/* films without the very short ones. From our church also what was sent live */
async function read(c) { const b = c.id.slice(2), L = c.c ? (await Promise.all([list("UULF" + b), list("UULV" + b)])).flat() : (await list("UULF" + b)).filter(x => !TALK.test(x.t)); return L.sort((a, b) => b.at - a.at).slice(0, 8); }
const tz = () => new Date(Date.now() + 108e5);
/* the last Saturday that has begun, from 8 in the morning in Dar es Salaam */
const week = () => { const d = new Date(tz() - 288e5); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 1) % 7); return d.toISOString().slice(0, 10); };
const load = async kv => { const [w, s] = await Promise.all([kv.get("songs:who", "json"), kv.get("songs:state", "json")]); return [w || FIRST, s || { list: [], known: {}, wait: [], next: 0, tick: 0, week: week(), job: null }]; };
/* reads the next few channels */
export async function look(who, st, now = Date.now()) {
  const on = who.filter(c => c.on), turn = []; for (let i = 0; i < Math.min(ONE, on.length); i++) turn.push(on[(st.next + i) % on.length]); st.next = on.length ? (st.next + ONE) % on.length : 0;
  await Promise.all(turn.map(async c => { let L; try { L = await read(c); } catch (e) { (st.bad ||= {})[c.id] = short(e.message, 60); return; } if (st.bad) delete st.bad[c.id];
    const old = new Set(st.list.filter(x => x.c === c.id).map(x => x.v)), last = st.known[c.id] || 0; L = L.filter(x => now - x.at < 120 * DAY);
    /* the first look at a channel tells nobody. Afterwards only what came after the newest one we knew */
    if (last) L.filter(x => !old.has(x.v) && x.at > last && now - x.at < 10 * DAY).forEach(x => st.wait.push(x.v));
    st.list = st.list.filter(x => x.c !== c.id).concat(L.map(x => ({ ...x, c: c.id }))); st.known[c.id] = Math.max(last, ...L.map(x => x.at), 1); }));
  const ids = new Set(on.map(c => c.id)); st.list = st.list.filter(x => ids.has(x.c)).sort((a, b) => b.at - a.at).slice(0, 220); st.wait = st.wait.filter(v => st.list.some(x => x.v === v)); return st;
}
/* one message for all that is new */
export function letter(who, st, day) {
  const N = st.wait.map(v => st.list.find(x => x.v === v)).filter(Boolean), name = x => who.find(c => c.id === x.c), song = N.filter(x => !name(x)?.c), own = N.filter(x => name(x)?.c); if (!N.length) return null;
  const t = song.length > 1 ? `Nyimbo mpya ${song.length} za wiki / ${song.length} new songs this week` : song.length ? `Wimbo mpya / New song: ${name(song[0]).n}` : name(own[0]).n, b = [...song.slice(0, 4).map(x => song.length > 1 && !x.t.toLowerCase().includes(name(x).n.toLowerCase()) ? name(x).n + ": " + x.t : x.t), song.length > 4 ? `+ ${song.length - 4}` : "", own.length ? (song.length ? name(own[0]).n + ": " : "Video mpya ya kanisa letu / New from our church: ") + own[0].t : ""].filter(Boolean).join(". ");
  return { id: "songs-" + day, t: short(t, 90), b: short(b, 220), u: "new-songs.html" + (song.length ? "" : "#church"), from: 0 };
}
async function tell(kv, st) {
  const all = []; let cursor; do { const p = await kv.list({ prefix: "s:", cursor }); p.keys.forEach(k => { if (k.metadata && k.metadata.x !== "songs") all.push(k); }); cursor = p.list_complete ? null : p.cursor; } while (cursor);
  const j = st.job, now = all.slice(j.from, j.from + PART); st.job = j.from + PART < all.length ? { ...j, from: j.from + PART } : null; await kv.put("songs:state", JSON.stringify(st)); const k = await keys(kv), P = {}, text = JSON.stringify({ id: j.id, t: j.t, b: j.b, u: j.u });
  await Promise.all(now.map(async s => { const d = s.metadata; try { const o = new URL(d.e).origin; P[o] ||= pass(k, d.e); const r = await fetch(d.e, { method: "POST", headers: { Authorization: await P[o], TTL: "86400", Urgency: "normal", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" }, body: await seal(text, d.p, d.a) }); if (r.status === 404 || r.status === 410) await kv.delete(s.name); } catch {} }));
}
const show = (who, st) => ({ list: st.list, who, told: st.told || null, more: !!st.job, looked: st.tick });
async function open(kv) {
  const [who, st] = await load(kv), now = Date.now(), h = tz().getUTCHours();
  if (st.job) { await tell(kv, st); return show(who, st); }
  if (now - st.tick > EVERY) { st.tick = now; await kv.put("songs:state", JSON.stringify(st)); await look(who, st, now); const w = week(); if (w !== st.week && h >= 8 && h < 20) { const L = letter(who, st, w); if (L) { st.job = L; st.told = { id: L.id, t: L.t, b: L.b, u: L.u, at: now }; st.wait = []; } /* a Saturday without a new song passes in silence */ if (L || tz().getUTCDay() !== 6) st.week = w; } await kv.put("songs:state", JSON.stringify(st)); }
  return show(who, st);
}
/* a link of a channel or of one of its films gives the channel */
async function channel(text) {
  const s = String(text || "").trim(); let id = (s.match(/\b(UC[\w-]{22})\b/) || [])[1], page = ""; if (id) page = "channel/" + id; else { const at = (s.match(/(?:youtube\.com\/|^)(@[\w.-]{3,40})/) || [])[1], v = (s.match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/) || [])[1]; if (at) page = at; else if (v) { const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + v)); if (!r.ok) throw new No(400, "This film was not found."); page = ((await r.json()).author_url || "").replace(/^https?:\/\/www\.youtube\.com\//, ""); } }
  if (!page || !/^(channel\/UC[\w-]{22}|@[^/?#]{2,60})$/.test(decodeURIComponent(page))) throw new No(400, "Paste the link of a YouTube channel, or of one of its songs.");
  if (!id) { const h = await (await fetch("https://www.youtube.com/" + page, { headers: { "Accept-Language": "en", Cookie: "SOCS=CAI" } })).text(); id = (h.match(/"externalId":"(UC[\w-]{22})"/) || h.match(/channel_id=(UC[\w-]{22})/) || [])[1]; if (!id) throw new No(400, "This channel was not found. Paste the link of one of its songs."); }
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + id), x = r.ok ? await r.text() : "", n = clean((x.match(/<title>([^<]*)</) || [])[1]); if (!n) throw new No(400, "This channel was not found."); return { id, n: n.slice(0, 60), on: 1 };
}
async function change(kv, q) {
  /* a device says no, or yes again. It proves itself with its own secret */
  if (q.do === "quiet") { if (!/^[\w-]{1,128}$/.test(String(q.uid || ""))) throw new No(400, "This is not a device."); const n = await place(q.uid, String(q.sub?.endpoint || "")), d = (await kv.getWithMetadata(n)).metadata; if (!d || d.a !== String(q.sub?.keys?.auth || "")) return { quiet: null }; const { x, ...m } = d; if (!!x !== !!q.quiet) await kv.put(n, "1", { metadata: q.quiet ? { ...m, x: "songs" } : m }); return { quiet: !!q.quiet }; }
  const me = await person(q.token), u = await paper(q)("users/" + me); if (u?.status !== "active" || !LEADS.includes(u.role)) throw new No(403, "Only the Music Director chooses the singers."); let [who, st] = await load(kv);
  if (q.do === "follow") { const c = who.find(x => x.id === q.id); if (!c) throw new No(400, "This singer is not in the list."); c.on = q.on ? 1 : 0; if (!c.on) { st.list = st.list.filter(x => x.c !== c.id); st.wait = st.wait.filter(v => st.list.some(x => x.v === v)); delete st.known[c.id]; } }
  else if (q.do === "add") { const c = await channel(q.link), o = who.find(x => x.id === c.id); if (o) o.on = 1; else { if (who.length >= 60) throw new No(400, "60 singers are the most."); who.push(c); } await look([o || c], { ...st, next: 0, list: [], known: {}, wait: [] }).then(s => { st.list = st.list.filter(x => x.c !== c.id).concat(s.list).sort((a, b) => b.at - a.at); Object.assign(st.known, s.known); }); }
  else throw new No(400, "Unknown."); await Promise.all([kv.put("songs:who", JSON.stringify(who)), kv.put("songs:state", JSON.stringify(st))]); return show(who, st);
}
export async function onRequest({ request, env }) {
  const o = request.headers.get("Origin") || "", H = { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin", ...(FROM.includes(o) ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST" } : {}) }, out = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: H });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  try {
    /* a trial address has no store: it only shows that the open lists can be read */
    if (!env.PUSH) { if (new URL(request.url).hostname === "jwthub.pages.dev") return out({ error: "Not ready yet." }, 503); const st = await look(FIRST, { list: [], known: {}, wait: [], next: 0 }); return out({ ...show(FIRST, st), bad: st.bad || {} }); }
    if (request.method === "GET") return out(await open(env.PUSH)); if (request.method !== "POST" || o && !FROM.includes(o)) return out({ error: "Not allowed." }, 403);
    const t = await request.text(); if (t.length > 8000) return out({ error: "Too long." }, 413); let q; try { q = JSON.parse(t); } catch { return out({ error: "Not readable." }, 400); } return out(await change(env.PUSH, q));
  } catch (e) { return out({ error: e instanceof No ? e.message : "It did not work." }, e.code >= 400 ? e.code : 500); }
}
