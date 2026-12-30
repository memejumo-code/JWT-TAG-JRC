import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";

describe("rehearsal notes, ready answers under team messages, own phone numbers", () => {
  let env; const DAY = "2027-01-02", as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const people = [["boss", "super_admin"], ["md", "music_director"], ["adm", "admin"], ["tea", "member"], ["ann", "member"], ["ben", "member"], ["old", "member", "suspended"], ["wait", "member", "pending"]];
  const note = (u, more = {}) => ({ say: "late", why: "Bus", name: u, day: DAY, at: serverTimestamp(), ...more }), N = (u, id = u, d = DAY) => doc(as(u), "rehearsalNotes", d, "people", id);
  const ans = (u, more = {}) => ({ ans: "ok", ansBy: u, ansName: u, ansAt: serverTimestamp(), ...more });
  const re = (u, more = {}) => ({ say: "amen", name: u, at: serverTimestamp(), ...more }), R = (u, id = u, n = "n1") => doc(as(u), "notices", n, "react", id);
  const ph = (u, more = {}) => ({ num: "+255712345678", name: u, open: false, at: serverTimestamp(), ...more }), P = (u, id = u) => doc(as(u), "phones", id);
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-answers", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(), at = new Date();
    for (const [id, role, status = "active"] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes: ["vocalist"] });
    await setDoc(doc(f, "jwtTeachers", "tea"), { status: "active" }); await setDoc(doc(f, "notices", "n1"), { kind: "word", title: "Word", text: "x", href: "", by: "boss", byName: "boss", at });
    await setDoc(doc(f, "rehearsalNotes", DAY, "people", "ann"), { ...note("ann"), at }); await setDoc(doc(f, "phones", "tea"), { ...ph("tea", { open: true }), at }); await setDoc(doc(f, "phones", "ann"), { ...ph("ann"), at }); }); });

  test("a member writes only the own rehearsal note, and only the known words", async () => {
    for (const say of ["come", "way", "late", "no"]) await ok(setDoc(N("ben"), note("ben", { say })));
    await ok(deleteDoc(N("ben"))); await no(setDoc(N("ben", "ann"), note("ben"))); await no(deleteDoc(N("ben", "ann")));
    for (const m of [{ say: "maybe" }, { why: "x".repeat(121) }, { day: "2027-01-03" }, { extra: 1 }, { at: new Date() }, { ans: "ok" }]) await no(setDoc(N("ben"), note("ben", m)));
    await no(setDoc(N("ben", "ben", "someday"), note("ben", { day: "someday" })));
    for (const x of ["old", "wait"]) await no(setDoc(N(x), note(x)));
  });
  test("the reason is read by the teachers and leaders of the music, not by other members", async () => {
    for (const x of ["boss", "md", "adm", "tea"]) await ok(getDocs(collection(as(x), "rehearsalNotes", DAY, "people")));
    await ok(getDoc(N("ann"))); await no(getDoc(N("ben", "ann"))); await no(getDocs(collection(as("ben"), "rehearsalNotes", DAY, "people"))); await no(getDoc(N("old", "ann")));
  });
  test("a teacher gives a ready answer in the own name and changes nothing else", async () => {
    for (const x of ["tea", "md", "adm", "boss"]) await ok(updateDoc(N(x, "ann"), ans(x)));
    await no(updateDoc(N("ben", "ann"), ans("ben"))); await no(updateDoc(N("ann"), ans("ann"))); await no(updateDoc(N("tea", "ann"), ans("md"))); await no(updateDoc(N("tea", "ann"), ans("tea", { ans: "free words" }))); await no(updateDoc(N("tea", "ann"), ans("tea", { say: "come" }))); await no(updateDoc(N("tea", "ann"), ans("tea", { why: "" })));
    await ok(setDoc(N("ann"), note("ann", { say: "way" })));
  });
  test("one ready answer for each person under a team message", async () => {
    for (const x of ["ann", "tea", "boss"]) { await ok(setDoc(R(x), re(x))); await ok(setDoc(R(x), re(x, { say: "ready" }))); }
    await ok(getDocs(collection(as("ben"), "notices", "n1", "react"))); await ok(deleteDoc(R("ann")));
    await no(deleteDoc(R("ben", "tea"))); await no(setDoc(R("ben", "ann"), re("ben"))); await no(setDoc(R("ben", "ben", "none"), re("ben")));
    for (const m of [{ say: "hello all" }, { text: "words" }, { at: new Date() }, { name: "x".repeat(81) }]) await no(setDoc(R("ben"), re("ben", m)));
    for (const x of ["old", "wait"]) { await no(setDoc(R(x), re(x))); await no(getDocs(collection(as(x), "notices", "n1", "react"))); }
  });
  test("members see only the open numbers of teachers", async () => {
    await ok(getDocs(query(collection(as("ben"), "phones"), where("open", "==", true)))); await no(getDocs(collection(as("ben"), "phones"))); await no(getDoc(P("ben", "ann"))); await ok(getDoc(P("ann")));
    for (const x of ["tea", "md", "boss"]) await ok(getDocs(collection(as(x), "phones")));
    await ok(setDoc(P("ben"), ph("ben"))); await no(setDoc(P("ben"), ph("ben", { open: true }))); await ok(setDoc(P("md"), ph("md", { open: true }))); await no(setDoc(P("boss", "ann"), ph("boss"))); await no(deleteDoc(P("boss", "ann"))); await ok(deleteDoc(P("ann")));
    for (const m of [{ num: "abc" }, { num: "12" }, { extra: 1 }]) await no(setDoc(P("ben"), ph("ben", m)));
  });
});
