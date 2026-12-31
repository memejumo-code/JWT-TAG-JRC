/* A password for JWT. Who joined with Google has none, so the email way on the sign in page can never open for that account.
   Here the owner of the account makes one. Google stays as it is, and the two ways open the same account.
   Firebase takes a new password only from somebody who signed in some minutes ago, so an older sign in is confirmed with Google first. The password is never kept. */
import { auth } from "../../firebase-config.js";
import { EmailAuthProvider, GoogleAuthProvider, linkWithCredential, updatePassword, reauthenticateWithCredential } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import * as Mine from "./jwt-accounts.js";
import { ico, esc } from "./jwt-notice.js";
const T = (e, w) => window.JWTLang?.now === "sw" ? w : e, $ = i => document.getElementById(i), A = window.JWTAndroid;
const has = u => (u?.providerData || []).some(p => p.providerId === "password"), fresh = async u => { try { return Date.now() - new Date((await u.getIdTokenResult()).authTime).getTime() < 240000; } catch { return false; } };
const why = e => ({
  "auth/weak-password": T("Choose a longer password, 8 letters or numbers at least.", "Chagua nenosiri refu zaidi, angalau herufi au namba 8."),
  "auth/user-mismatch": T("That was another Google account. Choose the one of this JWT account.", "Hiyo ni akaunti nyingine ya Google. Chagua ile ya akaunti hii ya JWT."),
  "auth/network-request-failed": T("There is no internet. Try again when it is back.", "Hakuna intaneti. Jaribu tena ikirudi."),
  "auth/too-many-requests": T("Too many tries. Wait a few minutes.", "Umejaribu mara nyingi. Subiri dakika chache."),
  "auth/invalid-credential": T("Google did not finish. Press the button again.", "Google haikumaliza. Bonyeza kitufe tena.")
})[e.code] || T("It did not work: ", "Haikufanikiwa: ") + (e.message || e.code);
/* the same email may already count as taken, by this very account. Then the password is written straight to it */
const give = async (u, p) => { try { await linkWithCredential(u, EmailAuthProvider.credential(u.email, p)); } catch (e) { if (!["auth/email-already-in-use", "auth/provider-already-linked"].includes(e.code)) throw e; await updatePassword(u, p); } await u.reload?.(); };
const fromPage = () => { try { const g = JSON.parse(sessionStorage.getItem("jwt_google") || "null"); sessionStorage.removeItem("jwt_google"); return g && Date.now() - g.at < 120000 ? g.token : ""; } catch { return ""; } };

export async function passwordBox(B, open = false, note = "") {
  await auth.authStateReady?.(); const u = auth.currentUser; if (!B || !u?.email) return; B.hidden = false;
  if (has(u)) { B.innerHTML = `<div class="st-pass-on">${ico("key")}<span><b>${T("Email sign in is on", "Kuingia kwa barua pepe kumewashwa")}</b><small>${note || T("Forgot the password? Press Send password reset email on the sign in page.", "Umesahau nenosiri? Bonyeza kitufe cha kutuma barua pepe ya kubadili nenosiri kwenye ukurasa wa kuingia.")}</small></span></div>`; return; }
  B.innerHTML = `<button type="button" class="st-row" id="stPassGo" aria-expanded="false" aria-controls="stPassIn">${ico("key")}<span><b>${T("Make a password for JWT", "Weka nenosiri la JWT")}</b><small>${T("Then you can also sign in by email", "Kisha unaweza kuingia pia kwa barua pepe")}</small></span>${ico("arrow")}</button>
    <div id="stPassIn" hidden><p>${T("For", "Kwa")} <b translate="no">${esc(u.email)}</b>. ${T("Do not use the password of your Google account here.", "Usitumie hapa nenosiri la akaunti yako ya Google.")}</p>
    <button type="button" class="go" id="stPassG" hidden>${T("First confirm with Google", "Kwanza thibitisha kwa Google")}</button>
    <form id="stPassForm" hidden><input type="email" autocomplete="username" value="${esc(u.email)}" hidden><label for="stPass1">${T("New password", "Nenosiri jipya")}</label><input id="stPass1" type="password" autocomplete="new-password" minlength="8" required><label for="stPass2">${T("The same again", "Rudia hilo hilo")}</label><input id="stPass2" type="password" autocomplete="new-password" minlength="8" required><label class="st-see"><input type="checkbox" id="stSee"> ${T("Show it", "Lionyeshe")}</label><button type="submit" class="go">${T("Save the password", "Hifadhi nenosiri")}</button></form>
    <p id="stPassSay" role="status"></p></div>`;
  const say = t => { if ($("stPassSay")) $("stPassSay").textContent = t; }, step = async () => { const ok = await fresh(u); if ($("stPassG")) { $("stPassG").hidden = ok; $("stPassForm").hidden = !ok; } return ok; };
  const show = async on => { $("stPassIn").hidden = !on; $("stPassGo").setAttribute("aria-expanded", on); if (on) { if (!navigator.onLine) return say(T("Connect to the internet first.", "Unganisha intaneti kwanza.")); await step(); } };
  $("stPassGo").onclick = () => show($("stPassIn").hidden);
  $("stSee").onchange = e => { $("stPass1").type = $("stPass2").type = e.target.checked ? "text" : "password"; };
  const confirmed = async token => { if (!token) return; say(T("One moment…", "Subiri kidogo…")); try { await reauthenticateWithCredential(u, GoogleAuthProvider.credential(token)); await step(); say(T("Confirmed. Now write your new password.", "Imethibitishwa. Sasa andika nenosiri jipya.")); $("stPass1")?.focus(); } catch (e) { say(why(e)); } };
  $("stPassG").onclick = () => { if (!A?.googleSignIn) { location.href = "app-signin.html#password"; return; }
    window.JWTGoogle = () => confirmed(A.takeGoogle()); window.JWTGoogleClosed = () => say(T("No account was chosen. Press the button again.", "Hakuna akaunti iliyochaguliwa. Bonyeza kitufe tena.")); window.JWTGoogleBrowser = () => say(T("Choose your Google account in the browser, then tap Open JWT Hub.", "Chagua akaunti yako ya Google kwenye kivinjari, kisha bonyeza Open JWT Hub.")); if (!A.googleInside) window.JWTGoogleBrowser(); A.googleSignIn(); };
  $("stPassForm").onsubmit = async e => { e.preventDefault(); const p = $("stPass1").value, b = e.target.querySelector(".go"); if (p !== $("stPass2").value) return say(T("The two are not the same.", "Mawili hayafanani.")); if (p.length < 8) return say(why({ code: "auth/weak-password" }));
    b.disabled = true; say(T("Saving…", "Inahifadhi…")); try { await give(u, p); if (Mine.list().some(x => x.uid === u.uid)) await Mine.keep().catch(() => {}); return passwordBox(B, false, T("Saved. From now on you sign in with Google, or with your email and this password.", "Imehifadhiwa. Kuanzia sasa unaingia kwa Google, au kwa barua pepe na nenosiri hili.")); }
    catch (x) { b.disabled = false; if (x.code === "auth/requires-recent-login") { $("stPassForm").hidden = true; $("stPassG").hidden = false; return say(T("For safety, confirm with Google first.", "Kwa usalama, thibitisha kwa Google kwanza.")); } say(why(x)); } };
  const token = fromPage(); if (open || token) { await show(true); await confirmed(token); }
}
