// JWT Firebase client configuration
// Firebase web API keys identify the project; protect data with Authentication
// and Firestore Security Rules. Never place service-account credentials here.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore,
  doc,
  getDoc,
  getDocFromCache,
  enableNetwork,
  disableNetwork,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBGQzYuRC3qzVctXuAOc4T4QS0TJHYWmgM",
  authDomain: "jwt-tag-jrc.firebaseapp.com",
  projectId: "jwt-tag-jrc",
  storageBucket: "jwt-tag-jrc.firebasestorage.app",
  messagingSenderId: "436838229049",
  appId: "1:436838229049:web:e2a08e22a061b978dd19e8"
};

export const app = initializeApp(firebaseConfig);

// Is there really internet? A phone or computer may be on Wi-Fi without data, so the website itself is asked.
// "yes", "no", or "slow" when it did not answer in time.
const ask = () => fetch(new URL("app-update.txt", import.meta.url), { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout?.(4000) }).then(r => r.ok ? "yes" : "no", e => e?.name === "TimeoutError" ? "slow" : "no");
let net = ask();
const none = () => net.then(a => a === "no" ? true : new Promise(() => {}));

// Firebase App Check: reCAPTCHA Enterprise site key for JWT Hosting domains.
// Its script cannot load without internet, and the sign in would wait for it, so then it answers at once.
// The script is heavy for a small phone. A pass is kept on the device for a while, so the script is fetched only when
// a new pass is needed, not on every page.
class Check extends ReCaptchaEnterpriseProvider {
  initialize(app) { this.start = () => { this.start = null; super.initialize(app); }; }
  getToken() {
    if (!navigator.onLine) return Promise.reject(new Error("No internet"));
    this.start?.();
    return Promise.race([super.getToken(), none().then(() => { throw new Error("No internet"); }), new Promise((_, no) => setTimeout(no, 10000, new Error("The check took too long")))]);
  }
}
export const appCheck = initializeAppCheck(app, {
  provider: new Check("6Lf-8U4uAAAAABhm6lGPBH4gjJCk9GA3VdorKTUk"),
  isTokenAutoRefreshEnabled: true
});

// The same saved sign in as before, without the pop up helper. JWT signs in on the page itself, and on phones
// that helper loaded a Google frame on every page and held the page back until it arrived.
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
export const googleProvider = new GoogleAuthProvider();

// Offline persistence for Firestore data on supported browsers.
// If another tab already owns persistence, the SDK may fall back to memory cache.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

// Without internet the database is told at once, so pages use what is saved here and never wait for the server.
const hasCopy = () => { try { return Object.keys(localStorage).some(k => k.startsWith("jwt_profile:")); } catch { return false; } };
// It is told to go online only after it was told to stay offline. Told while it is already online, it asks for everything
// a second time, and Google's server refuses what is still open ("Target ID already exists"): the page stayed empty.
let resting = false;
const away = () => { if (!resting) { resting = true; disableNetwork(db).catch(() => {}); } }, back = () => { if (resting) { resting = false; enableNetwork(db).catch(() => {}); } };
let again = 0;
const look = first => { if (first !== true) net = ask(); net.then(a => {
  clearTimeout(again);
  if (a === "no" && (hasCopy() || !navigator.onLine)) { away(); again = setTimeout(() => look(), 15000); } else if (a === "yes") back();
}); };
if (!navigator.onLine) away();
look(true);
addEventListener("offline", away);
addEventListener("online", () => look());

// The membership of the person who is signed in. A copy stays on this device, so a member who signed in once
// can open JWT without internet. It is removed at sign out, and checked again whenever there is internet.
const COPY = "jwt_profile:";
const keep = (uid, data) => { try { localStorage.setItem(COPY + uid, JSON.stringify(data, (k, v) => v && typeof v === "object" && "seconds" in v && "nanoseconds" in v ? undefined : v)); } catch {} };
const kept = uid => { try { const p = JSON.parse(localStorage.getItem(COPY + uid)); return p ? { id: uid, exists: () => true, data: () => ({ ...p }) } : null; } catch { return null; } };
export async function myProfile(user) {
  const ref = doc(db, "users", user.uid), copy = kept(user.uid);
  if (!navigator.onLine) {
    const s = await getDocFromCache(ref).catch(() => null);
    if (s?.exists()) return s;
    if (copy) return copy;
  }
  const fresh = getDoc(ref).catch(e => { if (e?.code === "already-exists") return new Promise(done => setTimeout(done, 300)).then(() => getDoc(ref)); throw e; }).then(s => {
    if (!s.metadata.fromCache) { if (s.exists()) keep(user.uid, s.data()); else try { localStorage.removeItem(COPY + user.uid); } catch {} }
    return s;
  });
  if (!copy) return fresh;
  // The page opens with the copy. When the server later says another role or status, the page opens once more with it.
  fresh.then(s => { if (s.metadata.fromCache) return; const a = copy.data(), b = s.exists() ? s.data() : {}; if (a.role !== b.role || a.status !== b.status) location.reload(); }).catch(() => {});
  return Promise.race([
    fresh.catch(e => { if (e?.code === "unavailable" || e?.code === "already-exists") return copy; throw e; }),
    none().then(() => copy),
    new Promise(done => setTimeout(done, 300, copy))
  ]);
}
// The member this device remembers, so a page can show itself at once. Google confirms the person behind it;
// is it somebody else, or nobody, the copy goes away and the page opens again. The database asks for the real sign in anyway.
const drop = () => { try { Object.keys(localStorage).filter(k => k.startsWith(COPY)).forEach(k => localStorage.removeItem(k)); } catch {} };
let sure = null;
export function remembered() {
  let id = ""; try { const K = Object.keys(localStorage).filter(k => k.startsWith(COPY)); if (K.length === 1) id = K[0].slice(COPY.length); } catch {}
  const s = id && kept(id); if (!s || s.data().status !== "active") return null;
  sure ||= auth.authStateReady().then(() => { const u = auth.currentUser; if (u?.uid !== id) { drop(); location.reload(); return; } return myProfile(u); }).catch(() => {});
  const p = s.data(); return { user: { uid: id, email: p.email || "", displayName: p.displayName || "" }, profile: s };
}
// Calls back with the person and the membership: at once from the copy, or else after Google answered.
export function onMember(f) {
  const r = remembered(); if (r) { f(r.user, r.profile); return; }
  onAuthStateChanged(auth, async user => { if (!user) return f(null); let s = null, bad = null; try { s = await myProfile(user); } catch (e) { bad = e; } f(user, s, bad); });
}
onAuthStateChanged(auth, user => { if (!user) try { Object.keys(localStorage).filter(k => k.startsWith(COPY)).forEach(k => localStorage.removeItem(k)); } catch {} });
