/* JWT rings also when it is closed. This page gives the address of the device to the sender on jwthub.pages.dev,
   and tells the sender when a message was written. Without internet or without permission everything else works as before. */
const root = new URL("../../", import.meta.url).href, API = "https://jwthub.pages.dev/api/push", KEY = "jwt_push", A = window.JWTAndroid;
const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, put = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
const call = async o => { const r = await fetch(API, o ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) } : {}), d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || "It did not work."); return d; };
const pass = async () => { const [{ auth, appCheck }, C] = await Promise.all([import("../../firebase-config.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js")]); if (!auth.currentUser) throw Error("Sign in again."); return { uid: auth.currentUser.uid, token: await auth.currentUser.getIdToken(), check: await C.getToken(appCheck).then(t => t.token, () => "") }; };
const native = () => !!A?.pushStart, web = () => !A && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
/* old: the app is too old. no: this browser cannot. off: not allowed. ask: may be asked. on */
export function state() { if (A && !native()) return "old"; if (native()) return A.pushAllowed() ? get().on ? "on" : "ask" : get().asked ? "off" : "ask"; if (!web()) return "no"; return Notification.permission === "denied" ? "off" : Notification.permission === "granted" && get().on ? "on" : "ask"; }
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function address(key) {
  if (native()) { A.pushStart(key); for (let i = 0; i < 60; i++) { const t = A.pushInfo(); if (t && t[0] === "{") return JSON.parse(t); if (t && i > 8) throw Error(t); await new Promise(r => setTimeout(r, 500)); } throw Error("The phone gave no address. Google Play services must be on."); }
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(no, 15000, Error("Open JWT once more, then try again.")))]); let s = await reg.pushManager.getSubscription(); const same = s?.options?.applicationServerKey; if (s && same && String(new Uint8Array(same)) !== String(bytes(key))) { await s.unsubscribe(); s = null; }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); return s.toJSON();
}
/* ask: a person pressed a button, so the device may ask for permission */
export async function start(ask) {
  if (!native() && !web()) return state(); if (!navigator.onLine) { if (ask) throw Error("There is no internet now."); return state(); }
  if (native()) { if (!A.pushAllowed()) { if (!ask) return state(); put({ ...get(), asked: 1 }); A.pushAsk(); for (let i = 0; i < 80 && !A.pushAllowed(); i++) await new Promise(r => setTimeout(r, 500)); if (!A.pushAllowed()) return "off"; } }
  else if (Notification.permission !== "granted") { if (!ask) return state(); if (await Notification.requestPermission() !== "granted") return state(); }
  const me = await pass(), was = get(); if (!ask && was.on && was.uid === me.uid && Date.now() - was.at < 432e5) return "on";
  const { key } = await call(), s = await address(key), sub = { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }; if (was.on && was.uid !== me.uid) await call({ do: "off", uid: was.uid, sub: was.sub || sub }).catch(() => {});
  await call({ do: "on", ...me, sub, kind: A ? "app" : /Mobi|Android|iPhone|iPad/.test(navigator.userAgent) ? "phone" : "computer" }); put({ on: 1, uid: me.uid, sub, at: Date.now() }); return "on";
}
/* the person signs out: this device no longer rings for them */
export async function stop() { const w = get(); if (!w.on) return; put(null); try { A?.pushStop?.(); } catch {} await call({ do: "off", uid: w.uid, sub: w.sub }).catch(() => {}); }
/* a message was written. what: notice (id), chat (the member's id), one (to, title, text, href) */
export async function ring(what, o = {}) {
  if (!navigator.onLine) return 0; let n = 0; try { const me = await pass(); let from = 0; for (let i = 0; i < 40; i++) { const r = await call({ do: "send", what, ...me, ...o, from }); n += r.sent || 0; if (!r.more) break; from = r.more; } } catch (e) { console.warn("JWT ring:", e?.message); if (o.loud) throw e; } return n;
}
export const test = () => ring("test", { loud: 1 });
