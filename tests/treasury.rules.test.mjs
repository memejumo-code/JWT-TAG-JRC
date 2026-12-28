import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";

// The writes are the same as in assets/js/jwt-treasury.js and assets/js/jwt-outfits.js.
describe("the Treasurer's book and what the team wears", () => {
  let env; const as = u => env.authenticatedContext(u, { email: u + "@example.com" }).firestore(), at = () => serverTimestamp();
  const people = [["boss", "super_admin"], ["md", "music_director"], ["cha", "member"], ["asi", "member"], ["sec", "member"], ["tre", "member"], ["cos", "member"], ["ann", "member"], ["ben", "member"]];
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-treasury", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status: "active", memberTypes: [] }); await setDoc(doc(f, "settings", "offices"), { cp1: "cha", cp2: "asi", sec: "sec", tre: "tre", costume: "cos", names: {}, away: false }); }); });
  const cash = (by, more = {}) => ({ kind: "in", amount: 5000, what: "Offering", date: "2026-12-26", month: "2026-12", uid: "", name: "", cat: "offering", way: "cash", by, byName: by, state: "ok", at: at(), ...more });

  test("new kinds of money, only from the Treasurer", async () => {
    await ok(setDoc(doc(as("tre"), "money", "a"), cash("tre"))); await ok(setDoc(doc(as("tre"), "money", "b"), cash("tre", { cat: "event", ev: "e1", uid: "ann", name: "Ann" }))); await ok(setDoc(doc(as("tre"), "money", "c"), cash("tre", { cat: "fine", owe: "o1", uid: "ann", way: "phone" })));
    await no(setDoc(doc(as("tre"), "money", "x"), cash("tre", { cat: "bribe" }))); await no(setDoc(doc(as("tre"), "money", "x"), cash("tre", { way: "gold" }))); await no(setDoc(doc(as("tre"), "money", "x"), cash("tre", { extra: 1 }))); for (const u of ["cha", "sec", "ann", "boss", "md"]) await no(setDoc(doc(as(u), "money", "x"), cash(u)));
    await ok(setDoc(doc(as("tre"), "money", "o"), cash("tre", { kind: "out", cat: "care", state: "waiting" }))); await no(setDoc(doc(as("tre"), "money", "x"), cash("tre", { kind: "out", cat: "care" })));
    const slip = by => ({ pic: "data:image/jpeg;base64,AAAA", by, at: at() }); await ok(setDoc(doc(as("tre"), "money", "o", "slip", "now"), slip("tre"))); await no(setDoc(doc(as("ann"), "money", "a", "slip", "now"), slip("ann"))); await no(getDoc(doc(as("ann"), "money", "o", "slip", "now"))); await ok(getDoc(doc(as("cha"), "money", "o", "slip", "now"))); await no(setDoc(doc(as("tre"), "money", "o", "slip", "now"), slip("tre")));
  });
  test("events that need money", async () => {
    const e = (by, more = {}) => ({ title: "Child blessing", kind: "blessing", date: "2027-01-10", goal: 100000, each: 5000, who: [], note: "", state: "open", by, byName: by, at: at(), ...more });
    await ok(setDoc(doc(as("tre"), "moneyEvents", "e"), e("tre"))); await ok(setDoc(doc(as("cha"), "moneyEvents", "f"), e("cha", { date: "" }))); await ok(setDoc(doc(as("tre"), "moneyEvents", "e"), e("tre", { state: "closed" }))); for (const u of ["sec", "ann", "md", "boss", "asi"]) await no(setDoc(doc(as(u), "moneyEvents", "x"), e(u))); await no(setDoc(doc(as("tre"), "moneyEvents", "x"), e("tre", { goal: -1 }))); await ok(getDocs(collection(as("ann"), "moneyEvents"))); await no(deleteDoc(doc(as("tre"), "moneyEvents", "e")));
  });
  test("every member sees a fine until it is paid", async () => {
    const f = (by, more = {}) => ({ kind: "fine", uid: "ann", name: "Ann", amount: 2000, why: "Late", date: "2026-12-26", state: "open", by, byName: by, at: at(), ...more }), set = (u, id, state) => updateDoc(doc(as(u), "owes", id), { state, okBy: u, okAt: at() });
    await ok(setDoc(doc(as("tre"), "owes", "a"), f("tre"))); await ok(setDoc(doc(as("cha"), "owes", "b"), f("cha"))); for (const u of ["sec", "ann", "md", "boss"]) await no(setDoc(doc(as(u), "owes", "x"), f(u))); await no(setDoc(doc(as("tre"), "owes", "x"), f("tre", { state: "paid" })));
    await ok(getDocs(query(collection(as("ann"), "owes"), where("uid", "==", "ann")))); await ok(getDoc(doc(as("ben"), "owes", "a"))); await ok(getDocs(query(collection(as("ben"), "owes"), where("state", "==", "open")))); await no(getDocs(collection(as("ben"), "owes"))); await no(getDocs(collection(as("md"), "owes"))); await no(getDocs(query(collection(as("ben"), "owes"), where("uid", "==", "ann")))); await ok(getDocs(collection(as("sec"), "owes")));
    await no(set("ann", "a", "paid")); await no(set("tre", "a", "forgiven")); await ok(set("tre", "a", "paid")); await no(getDoc(doc(as("ben"), "owes", "a"))); await ok(getDoc(doc(as("ann"), "owes", "a"))); await ok(set("tre", "a", "open")); await ok(set("cha", "a", "forgiven")); await no(set("tre", "a", "open")); await no(updateDoc(doc(as("tre"), "owes", "b"), { amount: 1, okBy: "tre", okAt: at() })); await no(deleteDoc(doc(as("tre"), "owes", "b")));
  });
  test("counting the cash, and the offering days", async () => {
    const c = by => ({ date: "2026-12-28", cash: 4000, book: 5000, note: "", by, byName: by, at: at() }); await ok(setDoc(doc(as("tre"), "moneyCounts", "a"), c("tre"))); await no(setDoc(doc(as("cha"), "moneyCounts", "x"), c("cha"))); await no(updateDoc(doc(as("tre"), "moneyCounts", "a"), { cash: 5000 })); await no(getDocs(collection(as("ann"), "moneyCounts")));
    const d = by => ({ amount: 5000, offer: [6], due: 28, skip: ["2026-12-19"], by, at: at() }); await ok(setDoc(doc(as("tre"), "settings", "dues"), d("tre"))); await ok(setDoc(doc(as("cha"), "settings", "dues"), d("cha"))); await no(setDoc(doc(as("ann"), "settings", "dues"), d("ann"))); await no(setDoc(doc(as("md"), "settings", "dues"), d("md"))); await ok(getDoc(doc(as("ann"), "settings", "dues")));
  });
  test("what the team wears", async () => {
    const o = (by, more = {}) => ({ title: "Sunday", when: "day", from: "2027-01-03", to: "2027-01-03", days: ["d1"], women: { style: "gown", c1: "#ffffff" }, men: { style: "suit", c1: "#111111" }, note: "", ready: "", costW: 0, costM: 0, by, byName: by, at: at(), ...more });
    for (const u of ["cos", "sec", "cha", "md", "boss"]) await ok(setDoc(doc(as(u), "outfits", u), o(u))); await no(setDoc(doc(as("ann"), "outfits", "x"), o("ann"))); await no(setDoc(doc(as("cos"), "outfits", "x"), o("cos", { when: "never" }))); await ok(getDocs(collection(as("ann"), "outfits"))); await no(deleteDoc(doc(as("ann"), "outfits", "cos"))); await ok(deleteDoc(doc(as("cos"), "outfits", "md")));
    const p = by => ({ pic: "data:image/jpeg;base64,AAAA", by, at: at() }), pic = (u, s) => doc(as(u), "outfits", "cos", "pics", s); await ok(setDoc(pic("cos", "women"), p("cos"))); await no(setDoc(pic("ann", "men"), p("ann"))); await no(setDoc(pic("cos", "other"), p("cos"))); await no(setDoc(pic("cos", "men"), { ...p("cos"), pic: "https://example.com/a.jpg" })); await ok(getDoc(pic("ann", "women"))); await no(deleteDoc(pic("ann", "women"))); await ok(deleteDoc(pic("cos", "women")));
    await ok(setDoc(doc(as("cos"), "outfits", "cos"), o("cos", { women: { mode: "pic", link: "https://pin.it/abc" } }))); await no(setDoc(doc(as("cos"), "outfits", "cos"), o("cos", { women: { mode: "pic", link: "javascript:alert(1)" } })));
    const h = { a: "yes", name: "Ann", at: at() }; await ok(setDoc(doc(as("ann"), "outfits", "cos", "have", "ann"), h)); await no(setDoc(doc(as("ben"), "outfits", "cos", "have", "ann"), h)); await no(setDoc(doc(as("ann"), "outfits", "cos", "have", "ann"), { ...h, a: "no" })); await ok(getDocs(collection(as("cos"), "outfits", "cos", "have"))); await no(getDocs(collection(as("ben"), "outfits", "cos", "have"))); await ok(getDoc(doc(as("ann"), "outfits", "cos", "have", "ann")));
  });
  test("the money report in totals is for the whole team, and only the Treasurer, the Chairperson and the Super Admin write it", async () => {
    const r = (by, more = {}) => ({ start: 0, got: { offering: 5000 }, spent: { food: 1000 }, by, at: at(), ...more }), d = u => doc(as(u), "moneyReports", "2026-12");
    await ok(setDoc(d("tre"), r("tre"))); await ok(setDoc(d("cha"), r("cha"))); await ok(setDoc(d("boss"), r("boss")));
    for (const u of ["ann", "md", "sec", "cos"]) { await ok(getDoc(d(u))); await no(setDoc(d(u), r(u))); await no(deleteDoc(d(u))); }
    await no(setDoc(d("tre"), r("ann"))); await no(setDoc(d("tre"), r("tre", { names: ["Ann"] }))); await no(setDoc(d("tre"), r("tre", { got: { Ann: 5 } }))); await no(setDoc(doc(as("tre"), "moneyReports", "all"), r("tre")));
    await no(getDocs(collection(as("ann"), "money"))); await no(getDocs(collection(as("md"), "money")));
  });
});
