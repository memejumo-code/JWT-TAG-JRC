/* The version, who built JWT Hub, and how a person knows that the app is the real one. Shown in Settings, App and updates, and in About JWT Hub.
   Write here only what is true and can be checked. JWT Hub is not in Google Play and Google has not checked it, so it never says that it was verified by Google.
   The version number and its date come from assets/whats-new.json ("web" and the newest news). */
const A = window.JWTAndroid, KEY = "4bcbb77ab4988daf3e95bf40d04c56263d1b946fd1e1ee0c5f99ea223c072d8e";
let web = null; const news = () => web ||= fetch(new URL("../whats-new.json", import.meta.url)).then(r => r.json()).then(d => ({ n: d.web, day: String(d.news[0].id).slice(0, 10) })).catch(() => { web = null; return null; });
export const who = async sw => {
  const T = (en, s) => sw ? s : en, v = await news(), day = v && new Date(v.day + "T12:00").toLocaleDateString(sw ? "sw-TZ" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const rows = [
    [T("Version", "Toleo"), [A?.version ? T("Android app ", "App ya Android ") + A.version() : "", v ? T("JWT ", "JWT ") + v.n + ", " + day : ""].filter(Boolean).join("<br>") || "JWT Hub"],
    [T("Built by", "Imejengwa na"), `<b translate="no">Dr. Mwinamila Emmanuel</b><br>${T("Known as Dr. Miller. A doctor by profession.", "Anajulikana kama Dr. Miller. Ni daktari kitaaluma.")}`],
    [T("Built for", "Imejengwa kwa ajili ya"), "Jerusalem Worship Team, TAG Jerusalem Revival Centre"],
    [T("Comes from", "Inatoka"), T("jwthub.pages.dev. It is not in the Google Play Store.", "jwthub.pages.dev. Haipo Google Play Store.")]];
  if (A) rows.push([T("Proof that it is the real app", "Uthibitisho kuwa ni app halisi"), `${T("Every JWT Hub app is signed with our own key. Android refuses an update that is not signed with the same key.", "Kila app ya JWT Hub imesainiwa kwa ufunguo wetu wenyewe. Android inakataa sasisho ambalo halijasainiwa kwa ufunguo huo.")}<details><summary>${T("Show the fingerprint of the key", "Onyesha alama ya ufunguo")}</summary><code translate="no">SHA-256<br>${KEY.toUpperCase().match(/../g).join(":").replace(/((?:..:){7}..):/g, "$1<br>")}</code></details>`]);
  return `<dl class="who">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`;
};
