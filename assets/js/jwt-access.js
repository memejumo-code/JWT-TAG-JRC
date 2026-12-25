import { auth } from "../../firebase-config.js";
import { signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// A page could not open. Only an account that is not an active member is signed out.
// Weak internet, or a page meant for another role, must never end the sign in.
export async function accessFailed(error, base = "./") {
  const text = String(error?.message || ""), own = !error?.code && error?.name === "Error";
  const gone = own && /no jwt member profile|not active|active jwt membership/i.test(text);
  console.warn("JWT page did not open:", error);
  if (gone) try { sessionStorage.setItem("jwt_gone", "1"); } catch {} // the sign in page says why
  if (gone) await signOut(auth).catch(() => {});
  document.getElementById("jwtNotice")?.remove();
  const box = document.createElement("div"), card = document.createElement("div");
  box.id = "jwtNotice"; box.setAttribute("role", "alertdialog"); box.setAttribute("aria-label", "JWT message");
  box.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:rgba(3,16,12,.94);visibility:visible;font:16px/1.5 Inter,system-ui,sans-serif";
  card.style.cssText = "max-width:420px;width:100%;padding:24px;border-radius:18px;background:#0f3129;color:#f4f1e8";
  const add = (tag, words, css) => { const e = document.createElement(tag); e.textContent = words; e.style.cssText = css; card.append(e); return e; };
  add("h2", gone ? "Your membership is not active" : own ? "This page is not for your role" : "JWT could not connect", "margin:0 0 8px;font-size:21px;color:#e8c37b");
  add("p", gone ? "Your registration may still be waiting, or your membership was stopped. Contact the Music Director." : own ? text : "You are still signed in. Check your internet and try again.", "margin:0 0 18px");
  const button = (words, go, main) => { const b = add("button", words, "display:block;width:100%;min-height:48px;margin-top:10px;border-radius:12px;font:600 16px Inter,system-ui,sans-serif;cursor:pointer;" + (main ? "border:0;background:#e8c37b;color:#10231d" : "border:1px solid #4c6f64;background:none;color:#f4f1e8")); b.type = "button"; b.onclick = go; return b; };
  let first;
  if (gone) first = button("Go to sign in", () => location.replace(base + "login.html"), true);
  else {
    if (!own) { first = button("Try again", () => location.reload(), true); addEventListener("online", () => location.reload(), { once: true }); }
    if (own || !/(^|\/)(index\.html)?$/.test(location.pathname) || base !== "./") { const h = button("Go home", () => location.replace(base + "index.html"), own); first = first || h; }
  }
  box.append(card); document.documentElement.append(box); first?.focus();
}
