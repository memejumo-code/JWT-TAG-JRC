/* JWT rings also when it is closed. This page gives the address of the device to the sender on jwthub.pages.dev,
   and tells the sender when a message was written. Without internet or without permission everything else works as before. */
/* true when the app for everyone (downloads) can ring too. Until then older apps are not sent to a download that does not help */
export const APP_READY = false;
const root = new URL("../../", import.meta.url).href, API = "https://jwthub.pages.dev/api/push", KEY = "jwt_push", A = window.JWTAndroid;
const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, put = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
const T = (e, w) => window.JWTLang?.now === "sw" ? w : e, late = (p, ms, words) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Error(words)), ms); })]).finally(() => clearTimeout(t)); };
/* nothing here may wait for ever: a mobile network can swallow a question without an answer */
const call = async o => { let r; for (let i = 0; !r; i++) { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000); try { r = await fetch(API, { signal: stop.signal, ...(o ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) } : {}) }); } catch { if (i) throw Error(T("This internet does not let the phone reach jwthub.pages.dev. Try WiFi or another SIM.", "Intaneti hii hairuhusu simu kufika jwthub.pages.dev. Jaribu WiFi au SIM nyingine.")); await new Promise(f => setTimeout(f, 1200)); } finally { clearTimeout(t); } } const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || T("The sender did not answer well. Try again.", "Mtumaji hakujibu vizuri. Jaribu tena.")); return d; };
const pass = async () => { const [{ auth, appCheck }, C] = await Promise.all([import("../../firebase-config.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js")]); await late(auth.authStateReady?.(), 15000, T("Google did not answer. Try again.", "Google haikujibu. Jaribu tena.")); if (!auth.currentUser) throw Error("Sign in again."); return { uid: auth.currentUser.uid, token: await late(auth.currentUser.getIdToken(), 15000, T("Google did not answer. Try again.", "Google haikujibu. Jaribu tena.")), check: await late(C.getToken(appCheck), 9000, "").then(t => t.token, () => "") }; };
const native = () => !!A?.pushStart, web = () => !A && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
/* old: the app is too old. no: this browser cannot. off: not allowed. ask: may be asked. on */
export function state() { if (A && !native()) return "old"; if (native()) return A.pushAllowed() ? get().on ? "on" : "ask" : get().asked ? "off" : "ask"; if (!web()) return "no"; return Notification.permission === "denied" ? "off" : Notification.permission === "granted" && get().on ? "on" : "ask"; }
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const know = () => { try { return JSON.parse(A.pushReport()); } catch { return null; } };
async function address(key, again) {
  if (native()) { again && A.pushAgain ? A.pushAgain(key) : A.pushStart(key); if (A.pushToneSet) { const t = localStorage.getItem("jwt_bell_sound"); if (t && t !== A.pushTone()) A.pushToneSet(t); } for (let i = 0; i < 60; i++) { const t = A.pushInfo(); if (t && t[0] === "{") return JSON.parse(t); if (t && i > 8) throw Error(t); await new Promise(r => setTimeout(r, 500)); } throw Error("The phone gave no address. Google Play services must be on."); }
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(no, 15000, Error("Open JWT once more, then try again.")))]); let s = await reg.pushManager.getSubscription(); const same = s?.options?.applicationServerKey; if (s && same && String(new Uint8Array(same)) !== String(bytes(key))) { await s.unsubscribe(); s = null; }
  s ||= await late(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }), 25000, T("The browser gave no address. Try again.", "Kivinjari hakikutoa anwani. Jaribu tena.")); return s.toJSON();
}
/* waits for the answer in the window of the phone. When the phone shows no window (it does that after two refusals), its settings open instead */
async function answer() {
  const here = () => { try { return top.document.hasFocus() && !document.hidden; } catch { return !document.hidden; } }; let away = false, back = 0;
  A.pushAsk(); for (let i = 0; i < 360; i++) { await new Promise(r => setTimeout(r, 500)); if (A.pushAllowed()) return true; if (!here()) { away = true; back = 0; } else if (away) { if (++back > 3) return false; } else if (i === 7) A.pushSettings(); else if (i > 24) return false; } return false;
}
/* ask: a person pressed a button, so the device may ask for permission. tell("allow") while the device asks, tell("join") while it is put on the list */
export async function start(ask, tell = () => {}) {
  if (!native() && !web()) return state(); if (!navigator.onLine) { if (ask) throw Error(T("There is no internet now.", "Hakuna intaneti sasa.")); return state(); }
  if (native()) { if (!A.pushAllowed()) { if (!ask) return state(); put({ ...get(), asked: 1 }); tell("allow"); if (!await answer()) return "off"; } }
  else if (Notification.permission !== "granted") { if (!ask) return state(); tell("allow"); if (await Notification.requestPermission() !== "granted") return state(); }
  tell("join"); const me = await pass(), was = get(); if (!ask && was.on && was.uid === me.uid && Date.now() - was.at < 432e5) return "on";
  const { key } = await call(), s = await address(key), sub = { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }; if (was.on && was.uid !== me.uid) await call({ do: "off", uid: was.uid, sub: was.sub || sub }).catch(() => {});
  await call({ do: "on", ...me, sub, kind: A ? "app" : /Mobi|Android|iPhone|iPad/.test(navigator.userAgent) ? "phone" : "computer" }); put({ on: 1, uid: me.uid, sub, at: Date.now() }); return "on";
}
/* the person signs out: this device no longer rings for them */
export async function stop() { const w = get(); if (!w.on) return; put(null); try { A?.pushStop?.(); } catch {} await call({ do: "off", uid: w.uid, sub: w.sub }).catch(() => {}); }
/* a message was written. what: notice (id), chat (the member's id), one (to, title, text, href) */
export async function ring(what, o = {}) {
  if (!navigator.onLine) return 0; let n = 0; try { const me = await pass(); let from = 0; for (let i = 0; i < 40; i++) { const r = await call({ do: "send", what, ...me, ...o, from }); n += r.sent || 0; if (!r.more) break; from = r.more; } } catch (e) { console.warn("JWT ring:", e?.message); if (o.loud) throw e; } return n;
}
/* goes through every step and says in plain words where it stops. say(list) is called after each step: [state, words], state yes, no or wait */
export async function check(say, T) {
  const L = [], put_ = (k, t) => { L.push([k, t]); say(L); }, turn = (k, t) => { L[L.length - 1] = [k, t]; say(L); }, end = (ok, need) => ({ ok, need }), n = know();
  if (A && !native()) { put_("no", T("This phone has app " + (A.version?.() || "") + ". Ringing needs app 2.2.0 or newer.", "Simu hii ina app " + (A.version?.() || "") + ". Kuita kunahitaji app 2.2.0 au mpya zaidi.")); return end(false); }
  if (!native() && !web()) { put_("no", T("This browser cannot ring when JWT is closed.", "Kivinjari hiki hakiwezi kuita JWT ikiwa imefungwa.")); return end(false); }
  if (!navigator.onLine) { put_("no", T("There is no internet now.", "Hakuna intaneti sasa.")); return end(false); }
  const may = native() ? A.pushAllowed() : Notification.permission === "granted"; put_(may ? "yes" : "no", may ? T("Notifications are allowed.", "Arifa zimeruhusiwa.") : T("Notifications are not allowed for JWT Hub.", "Arifa hazijaruhusiwa kwa JWT Hub.")); if (!may) return end(false, "allow");
  if (n) { const quiet = n.silent || !n.volume || n.loud === false; put_(quiet ? "no" : "yes", quiet ? n.loud === false ? T("The phone keeps the messages of JWT silent.", "Simu inanyamazisha ujumbe wa JWT.") : T("The phone is on silent, or its notification volume is zero.", "Simu iko kimya, au sauti ya arifa ni sifuri.") : T("The phone can be heard.", "Simu inaweza kusikika.")); if (!n.google) { put_("no", T("Google Play services are missing on this phone.", "Google Play services haipo kwenye simu hii.")); return end(false); } }
  put_("wait", T("Asking the sender of JWT.", "Inauliza mtumaji wa JWT.")); let me, sub, key; try { me = await pass(); ({ key } = await call()); turn("yes", T("You are signed in, and the sender answers.", "Umeingia, na mtumaji anajibu.")); } catch (e) { turn("no", T("The sender could not be asked: ", "Mtumaji hakuweza kuulizwa: ") + (e.message || e)); return end(false); }
  put_("wait", T("Asking Google for the address of this device.", "Inaomba Google anwani ya kifaa hiki.")); 
  try { const s = await address(key, true); sub = { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }; turn("yes", T("Google knows this device.", "Google inakijua kifaa hiki.")); } catch (e) { turn("no", T("Google gave no address: ", "Google haikutoa anwani: ") + (e.message || e)); return end(false); }
  put_("wait", T("Telling the sender of JWT.", "Inamwarifu mtumaji wa JWT.")); try { await call({ do: "on", ...me, sub, kind: A ? "app" : /Mobi|Android|iPhone|iPad/.test(navigator.userAgent) ? "phone" : "computer" }); put({ on: 1, uid: me.uid, sub, at: Date.now() }); turn("yes", T("The sender has this device on its list.", "Mtumaji ana kifaa hiki kwenye orodha.")); } catch (e) { turn("no", T("The sender said: ", "Mtumaji alisema: ") + e.message); return end(false); }
  put_("wait", T("Sending a test message.", "Inatuma ujumbe wa majaribio.")); const from = Date.now(); let r; try { for (let i = 0; i < 4; i++) { r = await call({ do: "send", what: "test", ...me }); if (r.sent || r.said) break; await new Promise(f => setTimeout(f, 5000)); } } catch (e) { turn("no", T("The sender said: ", "Mtumaji alisema: ") + e.message); return end(false); }
  if (!r?.sent) { turn("no", r?.said ? T("Google refused the message, number ", "Google ilikataa ujumbe, namba ") + r.said.join(", ") + "." : T("The list of the sender is not ready yet. Try again in one minute.", "Orodha ya mtumaji bado haiko tayari. Jaribu tena baada ya dakika moja.")); return end(false); }
  if (!n) { turn("yes", T("The test message was sent. It should have rung.", "Ujumbe wa majaribio umetumwa. Kifaa kilipaswa kuita.")); return end(true); }
  for (let i = 0; i < 40; i++) { const k = know(); if (k?.got >= from - 2000) { if (k.bad) { turn("no", T("The message came, but the phone could not open it: ", "Ujumbe ulifika, lakini simu haikuweza kuufungua: ") + k.bad); return end(false); } turn("yes", T("The test message came to this phone.", "Ujumbe wa majaribio umefika kwenye simu hii.")); put_(k.free ? "yes" : "no", k.free ? T("The phone lets JWT stay awake.", "Simu inairuhusu JWT kubaki macho.") : T("The phone may put JWT to sleep to save battery. Then nothing rings when JWT is closed.", "Simu inaweza kuilaza JWT ili kuokoa betri. Hapo haiiti ikiwa imefungwa.")); return end(true, k.free ? "house" : "free"); } await new Promise(f => setTimeout(f, 500)); }
  turn("no", T("The message was sent, but Google did not bring it to this phone within 20 seconds.", "Ujumbe umetumwa, lakini Google haikuuleta kwenye simu hii ndani ya sekunde 20.")); return end(false, "free");
}
export const test = () => ring("test", { loud: 1 });
