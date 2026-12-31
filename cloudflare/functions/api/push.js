/* The sender of JWT Hub. It rings a phone or computer also when JWT is closed.
   It holds no key of Google and no password: its own key pair is made here at the first call and never leaves this place.
   Who may send is decided by the database rules of JWT: the sender reads the message with the pass of the person who wrote it.
   Needs one KV store with the name PUSH. It keeps: vapid (the key pair) and s:<person>:<device> (where a device is reached). */
const PROJECT = "jwt-tag-jrc", HOME = "https://jwthub.pages.dev", FROM = [HOME, "https://memejumo-code.github.io"], BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/`;
const LEADS = ["admin", "music_director", "super_admin"], PART = 14, enc = new TextEncoder();
/* only the push services of the known browsers and phones may be called */
const SERVICE = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
const b64 = b => { let s = ""; new Uint8Array(b).forEach(x => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const raw = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
export class No extends Error { constructor(code, text) { super(text); this.code = code; } }

/* ---------- the key pair of the sender ---------- */
export async function keys(kv) {
  let k = await kv.get("vapid", "json"); if (k) return k;
  const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  k = { pub: b64(await crypto.subtle.exportKey("raw", p.publicKey)), jwk: await crypto.subtle.exportKey("jwk", p.privateKey) }; await kv.put("vapid", JSON.stringify(k)); return k;
}
export async function pass(k, to) {
  const key = await crypto.subtle.importKey("jwk", k.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]), J = o => b64(enc.encode(JSON.stringify(o)));
  const body = J({ typ: "JWT", alg: "ES256" }) + "." + J({ aud: new URL(to).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: HOME });
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(body)))}, k=${k.pub}`;
}
/* RFC 8291: only the device itself can read the message */
export async function seal(text, p256dh, auth) {
  const mac = async (key, data) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), data));
  const them = raw(p256dh), own = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), pub = new Uint8Array(await crypto.subtle.exportKey("raw", own.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", them, { name: "ECDH", namedCurve: "P-256" }, false, []) }, own.privateKey, 256));
  const ikm = await mac(await mac(raw(auth), secret), join(enc.encode("WebPush: info\0"), them, pub, new Uint8Array([1]))), prk = await mac(salt, ikm);
  const cek = (await mac(prk, enc.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16), nonce = (await mac(prk, enc.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}

/* ---------- who is asking ---------- */
let certs = null, certsAt = 0;
export async function person(token) {
  const [h, p, s] = String(token || "").split("."); if (!s) throw new No(401, "Sign in again.");
  let head, d; try { const read = x => JSON.parse(new TextDecoder().decode(raw(x))); head = read(h); d = read(p); } catch { throw new No(401, "Sign in again."); }
  if (!certs || Date.now() - certsAt > 36e5) { certs = (await (await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")).json()).keys; certsAt = Date.now(); }
  const c = certs.find(x => x.kid === head.kid), now = Date.now() / 1000;
  if (head.alg !== "RS256" || !c || d.aud !== PROJECT || d.iss !== "https://securetoken.google.com/" + PROJECT || !d.sub || d.exp < now || d.iat > now + 300) throw new No(401, "Sign in again.");
  const key = await crypto.subtle.importKey("jwk", { kty: c.kty, n: c.n, e: c.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, raw(s), enc.encode(h + "." + p))) throw new No(401, "Sign in again.");
  return d.sub;
}
const val = v => v == null ? null : "stringValue" in v ? v.stringValue : "booleanValue" in v ? v.booleanValue : "timestampValue" in v ? Date.parse(v.timestampValue) : "integerValue" in v ? Number(v.integerValue) : "arrayValue" in v ? (v.arrayValue.values || []).map(val) : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)])) : null;
/* reads a paper of the database as the person who asks, so the rules of JWT decide */
export const paper = q => async path => { const r = await fetch(BASE + path.split("/").map(encodeURIComponent).join("/"), { headers: { Authorization: "Bearer " + q.token, ...(q.check ? { "X-Firebase-AppCheck": q.check } : {}) } }); if (!r.ok) return null; const f = (await r.json()).fields || {}; return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)])); };
const fresh = t => t && Date.now() - t < 6e5, id = s => { if (!/^[\w-]{1,128}$/.test(String(s || ""))) throw new No(400, "This is not a message."); return String(s); };
const short = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n), page = h => /^(music-director\/)?[a-z0-9-]+\.html(#[\w=-]*)?$/i.test(h || "") ? h : "messages.html";

/* what is sent, and to whom */
async function letter(q, me, read) {
  if (q.what === "test") return { to: k => k === me, m: { id: "test", t: "JWT can ring on this device", b: "Messages and calls for help come like this, also when JWT is closed.", u: "messages.html" } };
  if (q.what === "notice") { const n = await read("notices/" + id(q.id)); if (!n || n.by !== me || !fresh(n.at)) throw new No(403, "This message may not be sent."); return { to: k => k !== me, m: { id: "t" + q.id, t: n.title, b: n.text, u: page(n.href) } }; }
  if (q.what === "chat") { const who = id(q.id), c = await read("supportChats/" + who); if (!c || c.lastBy !== me || !fresh(c.lastAt)) throw new No(403, "This message may not be sent."); const mine = who === me, call = mine && c.sharing === true && q.call === true;
    return { to: mine ? (k, d) => k !== me && d.r === "super_admin" : k => k === who, m: { id: call ? "call" + who : "h" + who, t: call ? c.name + " needs help now" : mine ? c.name : "Super Admin", b: call ? "The JWT screen is shared with you. Open it to help." : c.lastText, u: mine ? "support.html#" + who : "support.html", c: call } }; }
  /* a member said if he comes to the rehearsal: the teachers and the Music Director hear it */
  if (q.what === "rehearsal") { const day = String(q.day || ""); if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new No(400, "This is not a message."); const [n, o] = await Promise.all([read("rehearsalNotes/" + day + "/people/" + me), read("settings/offices")]); if (!n || !fresh(n.at)) throw new No(403, "This message may not be sent."); const T = new Set((Array.isArray(o?.teach) ? o.teach : []).map(x => x?.u).filter(Boolean)), S = { come: "Ninakuja / I am coming", way: "Niko njiani / On the way", late: "Nitachelewa / I will be late", no: "Sitaweza kuja / I cannot come" };
    return { to: (k, d) => k !== me && (T.has(k) || d.r === "music_director"), m: { id: "r" + day + me, t: n.name + ": " + (S[n.say] || ""), b: [n.why, "Mazoezi / Rehearsal " + day].filter(Boolean).join(". "), u: "messages.html#t=reh" } }; }
  /* a person who leads on a day cannot come: the teachers, the Music Director and whoever planned the day hear it. The database says so, not the caller */
  if (q.what === "come") { const [d, o] = await Promise.all([read("worshipDays/" + id(q.id)), read("settings/offices")]), a = d?.answers?.[me]; if (!d || !(d.leaderUids || []).includes(me) || a?.a !== "no" || !fresh(Number(a.at))) throw new No(403, "This message may not be sent.");
    const T = new Set((Array.isArray(o?.teach) ? o.teach : []).map(x => x?.u).filter(Boolean)), S = (d.slots || []).filter(s => (s.uids || []).includes(me)), who = S.map(s => s.names?.[s.uids.indexOf(me)]).find(Boolean) || "A leader";
    return { to: (k, x) => k !== me && (T.has(k) || k === d.by || x.r === "music_director"), m: { id: "n" + q.id + me, t: who + ": Sitaweza / I cannot", b: [a.note, S.map(s => s.part).join(", "), d.date + (d.time ? ", " + d.time : ""), "Chagua mtu mwingine / Choose another person"].filter(Boolean).join(". "), u: "teacher-workspace.html#days" } }; }
  if (q.what === "one") { const to = id(q.to), [u, t, o] = await Promise.all([read("users/" + me), read("jwtTeachers/" + me), read("settings/offices")]);
    if (!(LEADS.includes(u?.role) || u?.role === "team_admin" || t?.status === "active" || Object.values(o || {}).includes(me)) || u?.status !== "active") throw new No(403, "Only leaders and teachers may do this.");
    return { to: k => k === to && k !== me, m: { id: "m" + short(q.id, 60), t: q.title, b: q.text, u: page(q.href) } }; }
  throw new No(400, "This is not a message.");
}
async function send(kv, q, me) {
  const L = await letter(q, me, paper(q)), all = []; let cursor;
  do { const p = await kv.list({ prefix: q.what === "test" ? `s:${me}:` : "s:", cursor }); p.keys.forEach(k => { if (k.metadata && L.to(k.name.split(":")[1], k.metadata)) all.push(k); }); cursor = p.list_complete ? null : p.cursor; } while (cursor);
  const from = Math.max(0, Number(q.from) || 0), now = all.slice(from, from + PART), k = await keys(kv), passes = {}, text = JSON.stringify({ ...L.m, t: short(L.m.t, 90), b: short(L.m.b, 220) }); let ok = 0; const said = [];
  await Promise.all(now.map(async s => { const d = s.metadata; try {
    const o = new URL(d.e).origin; passes[o] ||= pass(k, d.e);
    const r = await fetch(d.e, { method: "POST", headers: { Authorization: await passes[o], TTL: L.m.c ? "120" : "172800", Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" }, body: await seal(text, d.p, d.a) });
    if (r.ok) ok++; else { said.push(r.status); if (r.status === 404 || r.status === 410) await kv.delete(s.name); }
  } catch { said.push(0); } }));
  return { sent: ok, of: all.length, ...(said.length ? { said } : {}), ...(from + PART < all.length ? { more: from + PART } : {}) };
}
export const place = async (uid, e) => `s:${uid}:${b64(await crypto.subtle.digest("SHA-256", enc.encode(e))).slice(0, 22)}`;
async function work(kv, q) {
  const e = String(q.sub?.endpoint || ""), a = String(q.sub?.keys?.auth || "");
  /* a device that signs out is forgotten. It proves itself with its own secret */
  if (q.do === "off") { const n = await place(id(q.uid), e), d = (await kv.getWithMetadata(n)).metadata; if (d && d.a === a) await kv.delete(n); return { off: true }; }
  /* a device asks if it still stands on the list. It proves itself with its own secret */
  if (q.do === "have") { const d = (await kv.getWithMetadata(await place(id(q.uid), e))).metadata; return { have: !!d && d.a === a }; }
  const me = await person(q.token);
  if (q.do === "on") {
    const p = String(q.sub?.keys?.p256dh || ""); if (!SERVICE.test(e) || e.length > 600 || raw(p).length !== 65 || raw(a).length !== 16) throw new No(400, "This device cannot be reached.");
    const u = await paper(q)("users/" + me); if (u?.status !== "active") throw new No(403, "Your JWT membership is not active.");
    const m = { e, p, a, r: String(u.role || "member").slice(0, 20), k: short(q.kind, 10) }, n = await place(me, e), was = (await kv.getWithMetadata(n)).metadata; /* this device said no to new songs */ if (was?.x) m.x = was.x; if (JSON.stringify(was) !== JSON.stringify(m)) await kv.put(n, "1", { metadata: m }); return { on: true };
  }
  if (q.do === "send") return send(kv, q, me);
  throw new No(400, "Unknown.");
}
export async function onRequest({ request, env }) {
  const o = request.headers.get("Origin") || "", H = { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin", ...(FROM.includes(o) ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST" } : {}) }, out = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: H });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: H }); if (!env.PUSH) return out({ error: "The sender is not ready yet." }, 503);
  try {
    if (request.method === "GET") return out({ key: (await keys(env.PUSH)).pub });
    if (request.method !== "POST" || o && !FROM.includes(o)) return out({ error: "Not allowed." }, 403);
    const t = await request.text(); if (t.length > 12000) return out({ error: "Too long." }, 413); let q; try { q = JSON.parse(t); } catch { return out({ error: "Not readable." }, 400); } return out(await work(env.PUSH, q));
  } catch (e) { return out({ error: e instanceof No ? e.message : "It did not work." }, e.code || 500); }
}
