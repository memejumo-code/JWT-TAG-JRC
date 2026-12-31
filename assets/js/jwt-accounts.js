/* My accounts on this device. A person who has several accounts of JWT (for example as Super Admin, as Music Director and one for testing)
   signs in once with each of them, and then changes from one to the other with one press, also without internet.
   What Google gave at the sign in stays on this device only, in the same kind of store that the sign in of one account uses. No password is ever kept.
   Things that belong to a person (role, alarms, what was read) are put aside for each account and brought back, so two accounts never mix. */
import { auth } from "../../firebase-config.js";
import { updateCurrentUser } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
const root = new URL("../../", import.meta.url).href, LIST = "jwt_accounts", ADD = "jwt_account_add", NEXT = "jwt_account_next", TRIP = "jwt_account_trip";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/* what belongs to the person and not to the device */
const OWN = /^jwt_(me|home|sun|simple|office|media|overseer|room|share|join|my_role|use_at|reviewers|ring_out|lead|phone_own|wait_read|news|later|call_done|chat_seen|sday|msg_(seen|by|since|told)|reh_\w+|alarm\w*|profile:.+|changes_seen:.+)$/;
const mine = () => { try { return Object.keys(localStorage).filter(k => OWN.test(k)); } catch { return []; } };
const aside = () => Object.fromEntries(mine().map(k => [k, localStorage.getItem(k)])), clean = (but = "") => { for (const k of mine()) if (k !== but) localStorage.removeItem(k); };

let dbp = null; const box = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open("jwt_accounts", 1); r.onupgradeneeded = () => r.result.createObjectStore("a", { keyPath: "uid" }); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; });
const act = (mode, f) => box().then(D => new Promise((ok, no) => { const t = D.transaction("a", mode), q = f(t.objectStore("a")); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || Error("storage")); }));
const card = r => ({ uid: r.uid, email: r.email, name: r.name, role: r.role, test: !!r.test });
/* the short list, without any sign in inside, for the menus */
export const list = () => read(LIST, []);
const note = async () => write(LIST, (await act("readonly", o => o.getAll())).sort((a, b) => a.at - b.at).map(card));

/* the account that is signed in now, with its things */
export async function keep(more = {}) {
  await auth.authStateReady?.(); const u = auth.currentUser; if (!u) return null; const was = await act("readonly", o => o.get(u.uid)) || { at: Date.now() }, p = read("jwt_profile:" + u.uid, {});
  const r = { ...was, uid: u.uid, email: u.email || p.email || "", name: p.displayName || u.displayName || was.name || "", role: String(p.role || was.role || "member"), user: JSON.parse(JSON.stringify(u.toJSON())), own: aside(), ...more }; await act("readwrite", o => o.put(r)); await note(); return r;
}
/* the sign in of another account takes the place of this one. Without anybody signed in it is written where Google's part looks for it when a page opens */
async function enter(r) {
  const now = auth.currentUser; if (now) try { return await updateCurrentUser(auth, now.constructor._fromJSON(auth, r.user)); } catch (e) { console.warn("JWT account:", e?.message); }
  await new Promise((ok, no) => { const q = indexedDB.open("firebaseLocalStorageDb", 1); q.onupgradeneeded = () => q.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" }); q.onerror = () => no(q.error); q.onsuccess = () => { const t = q.result.transaction("firebaseLocalStorage", "readwrite"); t.objectStore("firebaseLocalStorage").put({ fbase_key: `firebase:authUser:${auth.app.options.apiKey}:${auth.app.name}`, value: r.user }); t.oncomplete = () => { q.result.close(); ok(); }; t.onerror = () => no(t.error); }; });
}
const leave = where => { let w = window; try { while (w.parent !== w && w.parent.location.origin === location.origin) w = w.parent; } catch {} try { sessionStorage.clear(); } catch {} /* in the Android app and in full screen this page lies over the first one, and the first one lets nobody leave without this word */ try { w.JWTLeaving = true; } catch {} w.location.replace(root + where); };
export const homeOf = role => ({ super_admin: "super-admin.html", admin: "music-director/studio.html", music_director: "music-director/studio.html" })[String(role).toLowerCase()] || "member-dashboard.html";

/* change to another account */
export async function to(uid, where = "", role = "") {
  const r = await act("readonly", o => o.get(uid)); if (!r) throw Error("This account is not on this device."); await auth.authStateReady?.(); if (auth.currentUser && auth.currentUser.uid !== uid && !read(ADD, null)) await keep();
  if (role) { r.role = role; const k = "jwt_profile:" + uid, p = r.own?.[k] && JSON.parse(r.own[k]); r.own = p ? { [k]: JSON.stringify({ ...p, role }), jwt_me: JSON.stringify({ name: p.displayName || r.name || "JWT member", role: role.replace(/_/g, " "), photo: p.photoURL || "", teams: Array.isArray(p.memberTypes) ? p.memberTypes : [], part: p.practicePart || "", key: role }) } : {}; await act("readwrite", o => o.put(r)); await note(); }
  window.JWTForgetMember?.(); clean(); for (const [k, v] of Object.entries(r.own || {})) try { localStorage.setItem(k, v); } catch {} /* only one copy of a membership may lie here */ for (const k of mine()) if (k.startsWith("jwt_profile:") && k !== "jwt_profile:" + uid) localStorage.removeItem(k);
  const from = auth.currentUser?.uid; write(ADD, null); write(TRIP, from && from !== uid ? { from, uid, at: Date.now() } : null); await enter(r); leave(where || homeOf(r.role));
}
/* one more account: the present one is put aside, and the sign in page opens. until() gives the account that waits */
export async function add() { const r = await keep(); write(ADD, { uid: r.uid, name: r.name, at: Date.now() }); leave("login.html"); }
/* Google may refuse an account that was put aside, for example after a new password. Then the one before it still waits */
export const adding = () => { let a = read(ADD, null); const t = read(TRIP, null); if (!a && t && Date.now() - t.at < 60000 && !auth.currentUser) { const f = list().find(x => x.uid === t.from); if (f) write(ADD, a = { uid: f.uid, name: f.name, again: list().find(x => x.uid === t.uid)?.email || "", at: Date.now() }); } return a && list().some(x => x.uid === a.uid) ? a : null; };
export const back = () => { const a = read(ADD, null); return a ? to(a.uid) : null; };
/* the sign in of the new account succeeded */
export async function finish() { const u = auth.currentUser, a = adding(); if (!u || !a) return; if (u.uid !== a.uid) { window.JWTForgetMember?.(); clean("jwt_profile:" + u.uid); } write(ADD, null); await keep(); }
/* it did not (not registered, or not accepted yet): the account that waited signs in again behind the page */
export async function undo() { const a = adding(); if (!a) return false; const r = await act("readonly", o => o.get(a.uid)); if (!r) return false; await enter(r); return true; }
export async function remove(uid) { await act("readwrite", o => o.delete(uid)); await note(); }
/* sign out means everybody on this device */
export async function clear() { write(LIST, null); write(ADD, null); write(NEXT, null); write(TRIP, null); await act("readwrite", o => o.clear()).catch(() => {}); }
export async function test(uid, on) { for (const r of await act("readonly", o => o.getAll())) { const t = on && r.uid === uid; if (!!r.test !== t) { r.test = t; await act("readwrite", o => o.put(r)); } } await note(); }

/* The test account in another role. Only the Super Admin may give a role, so when another account is open JWT goes to the Super Admin first, gives it, and goes on */
export async function tryAs(db, me, uid, role) {
  if (!navigator.onLine) throw Error("net"); const L = list(), t = L.find(x => x.uid === uid); if (!t?.test) throw Error("This is not the test account."); if (me.boss && me.uid !== uid) { const C = await import("./jwt-changes.js"); if (C.roleOf({ role: t.role }) !== role) await C.change(db, me, { kind: "level", target: { id: uid, name: t.name }, change: { role }, note: "Test account" }); return to(uid, "", role); }
  const boss = L.find(x => x.role === "super_admin" && !x.test && x.uid !== me.uid); if (!boss) throw Error("boss"); write(NEXT, { uid, role, at: Date.now() }); return to(boss.uid, "settings.html#me");
}
export const next = () => { const n = read(NEXT, null); write(NEXT, null); return n && Date.now() - n.at < 120000 ? n : null; };
