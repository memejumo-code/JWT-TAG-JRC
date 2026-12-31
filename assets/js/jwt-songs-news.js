/* asks the sender on jwthub.pages.dev what is new from the singers JWT follows. Nothing of the member is sent.
   The answer stays on the device, so the page opens without internet too */
const API = "https://jwthub.pages.dev/api/songs", KEY = "jwt_new_songs", SEEN = "jwt_new_songs_seen";
export const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const put = d => { try { localStorage.setItem(KEY, JSON.stringify({ ...d, got: Date.now() })); } catch {} dispatchEvent(new Event("jwt:newsongs")); return d; };
const call = async o => { const r = await fetch(API, { cache: "no-store", signal: AbortSignal.timeout(25000), ...(o ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) } : {}) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || "The list did not answer."); return d; };
let on = null;
/* at most every 20 minutes on one device. While a message is still on its way to all phones, it asks again until it is done */
export const fresh = now => on ||= (async () => { try { again().catch(() => {}); const k = kept(); if (!navigator.onLine || !now && k && Date.now() - k.got < 12e5) return k; let d = put(await call()); for (let i = 0; d.more && i < 30; i++) d = put(await call()); return d; } finally { on = null; } })();
export const mark = () => { const L = kept()?.list || []; try { localStorage.setItem(SEEN, String(Math.max(Number(localStorage.getItem(SEEN)) || 0, ...L.map(x => x.at)))); } catch {} dispatchEvent(new Event("jwt:newsongs")); };
/* what came in the last two weeks and was not looked at here */
export const unseen = (d = kept()) => { let s = 0; try { s = Number(localStorage.getItem(SEEN)) || 0; } catch {} return (d?.list || []).filter(x => x.at > Math.max(s, Date.now() - 12096e5)); };
const pass = async () => { const [{ auth, appCheck }, C] = await Promise.all([import("../../firebase-config.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js")]); if (!auth.currentUser) throw Error("Sign in again."); return { token: await auth.currentUser.getIdToken(), check: await C.getToken(appCheck).then(t => t.token, () => "") }; };
export const change = async o => put(await call({ ...o, ...await pass() }));
/* this device alone: no message for new songs */
const push = () => { try { return JSON.parse(localStorage.getItem("jwt_push")) || {}; } catch { return {}; } };
export const quiet = () => { try { return localStorage.getItem("jwt_new_songs_quiet") === "1"; } catch { return false; } };
/* a device that gets a new address says its no once more */
const DONE = "jwt_new_songs_quiet_at", again = async () => { const p = push(), e = p.sub?.endpoint; if (!quiet() || !p.on || !e || localStorage.getItem(DONE) === e) return; const r = await call({ do: "quiet", uid: p.uid, sub: p.sub, quiet: true }); if (r.quiet) localStorage.setItem(DONE, e); };
export async function setQuiet(v) { const p = push(); if (p.on && p.sub) { const r = await call({ do: "quiet", uid: p.uid, sub: p.sub, quiet: v }); try { v && r.quiet ? localStorage.setItem(DONE, p.sub.endpoint) : localStorage.removeItem(DONE); } catch {} } try { v ? localStorage.setItem("jwt_new_songs_quiet", "1") : localStorage.removeItem("jwt_new_songs_quiet"); } catch {} }
