/* Private messages by the SIM card, without internet. Only the Android app can do it. Everything stays on the phone.
   JWT asks the phone for permission only when a person presses Send by SIM, because the permission is what Google Play Protect watches. */
const A = window.JWTAndroid;
/* In the app a page lies over the first one, and the phone speaks only to the first one. So its word and its answers are read there. A frame of another site cannot reach it */
const W0 = (() => { let w = window; try { while (w.parent !== w && w.parent.location.origin === location.origin) w = w.parent; } catch {} return w; })();
let key = W0.JWTSimKey || "";
/* the app gives the page its word once; without it the phone sends and reads nothing */
if (A?.simKey && !key) { try { A.simKey(); } catch {} for (let i = 0; i < 40 && !(key = W0.JWTSimKey || ""); i++) await new Promise(r => setTimeout(r, 50)); }

/* the app from 3.0.1 sends ordinary SMS by itself, and the answer comes into the SMS app: Google Play Protect blocks an app that may receive SMS */
export const ordinary = !!(A && key && A.simMe);
if (ordinary) try { A.simMe(key, (JSON.parse(localStorage.jwt_me || "{}") || {}).name || ""); } catch {}

export const can = () => !!(A && key && A.simState && A.simState() !== "none");
export const state = () => can() ? A.simState() : "none";
/* a phone without that door: an iPhone, or Android outside the app. There the phone's own SMS opens with the number and the words, and the person presses send. The answer comes into the SMS app */
const IOS = /iPhone|iPod/.test(navigator.userAgent);
export const plain = !can() && (IOS || /Android.*Mobile/.test(navigator.userAgent));
export const link = (to, text) => "sms:" + String(to || "").replace(/[^\d+]/g, "") + (IOS ? "?&body=" : "?body=") + encodeURIComponent(text);
export const open = (to, text) => { const a = document.createElement("a"); a.href = link(to, text); if (window.top !== window && !A) a.target = "_top"; document.body.append(a); a.click(); a.remove(); };
/* ask for the permission; true when it is given */
export const allow = () => new Promise(res => { if (!can()) return res(false); if (A.simState() === "on") return res(true); W0.JWTSimOn = () => res(true); W0.JWTSimNo = () => res(false); try { A.simAsk(); } catch { res(false); } });
export const settings = () => { try { A.simSettings(); } catch {} };
/* send one message. "" means it is on its way; any other word is the reason it did not go */
export const send = (to, text) => { try { return A.simSend(key, to, text); } catch { return "phone"; } };
/* everything written and received on this phone, newest last */
export const log = () => { try { return JSON.parse(A.simLog(key)); } catch { return []; } };
/* tell the phone whose number belongs to whom, so a message that comes rings with the right name and opens the right chat */
export const know = map => { try { A.simKnow(key, JSON.stringify(map)); } catch {} };
export const onChange = f => { addEventListener("jwt:sim", f); return () => removeEventListener("jwt:sim", f); };
/* true when the app can open the phone book to pick a number (no new permission; Android's own picker) */
export const canPick = () => !!(A && key && A.simPick);
/* open the phone book and resolve to the chosen number, or "" if none was chosen */
export const pick = () => new Promise(res => { if (!canPick()) return res(""); let done = false; const end = n => { if (done) return; done = true; try { W0.JWTPickedNumber = null; } catch {} res(String(n || "")); }; W0.JWTPickedNumber = n => end(n); try { A.simPick(key); } catch { end(""); } setTimeout(() => end(""), 120000); });
