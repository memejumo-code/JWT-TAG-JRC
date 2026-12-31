/* The version and who built JWT Hub. Shown in Settings, App and updates, and in About JWT Hub. Only these two, as the owner wants it,
   and in the Android app from 3.0.0 that its name is registered in the Android Developer Console (31 December 2026). That is not a verification of the builder by Google, so never write verified.
   The number comes from "web" in assets/whats-new.json; in the Android app the number of the app stands before it. */
const A = window.JWTAndroid;
let web = null; const news = () => web ||= fetch(new URL("../whats-new.json", import.meta.url)).then(r => r.json()).then(d => d.web).catch(() => { web = null; return ""; });
export const who = async sw => {
  const v = await news(), app = A?.version?.() || "";
  return `<p class="who">${sw ? "Toleo" : "Version"} <span translate="no">${app && v ? app + " (" + v + ")" : app || v}</span><br>${sw ? "Imejengwa na" : "Built by"} <b translate="no">Mwinamila Emmanuel</b>${A?.code?.() >= 16 ? "<br>" + (sw ? "Imesajiliwa Google kwa ajili ya Android" : "Registered with Google for Android") : ""}</p>`;
};
