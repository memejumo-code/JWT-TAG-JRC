import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, getDocs, collection, query, where, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { keyOf } from "../assets/js/jwt-song-key.js";

// The writes are the same as in assets/js/jwt-song-rules.js.
describe("the same song again", () => {
  let env; const as = u => env.authenticatedContext(u, { email: u + "@example.com" }).firestore(), D = "2027-03-07", T = "Bwana U Sehemu Yangu", K = keyOf(T);
  const people = [["boss", "super_admin"], ["md", "music_director"], ["tea", "member"], ["teb", "member"], ["ann", "member"], ["ben", "member"]];
  const song = (by, more = {}) => ({ memberUid: by, memberName: by, songId: "", title: T, artist: "", language: "Kiswahili", key: "G", link: "", lyrics: "", reason: "It fits the sermon", serviceDate: D, status: "pending", createdAt: serverTimestamp(), ...more });
  const P = (u, id = "p1") => doc(as(u), "songProposals", id), bring = (by, more, id) => setDoc(P(by, id), song(by, more));
  const used = (lastOn, prevOn = "", more = {}, title = T) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "songUse", keyOf(title)), { title, lastOn, prevOn, days: [lastOn], by: "md", at: new Date(), ...more }));
  const v = (by, status, more = {}) => ({ status, reviewNote: "", reviewedBy: by, reviewedByName: by, reviewedAt: serverTimestamp(), ...(status === "checked" ? { checkedBy: by, checkedByName: by } : {}), ...more });
  const slot = (by, keys = [K]) => ({ keys, titles: keys, by, at: serverTimestamp() });
  const yes = (by, status = "approved", keys = [K], day = D, more = {}, id = "p1") => { const f = as(by), b = writeBatch(f); b.update(doc(f, "songProposals", id), v(by, status, more)); if (keys) b.set(doc(f, "repeatSlots", day), slot(by, keys)); return b.commit(); };
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-repeats", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status: "active", memberTypes: [] }); for (const t of ["tea", "teb"]) await setDoc(doc(f, "jwtTeachers", t), { status: "active" }); await setDoc(doc(f, "settings", "songProposals"), { teacherUids: ["tea"], teacherNames: ["tea"] }); }); });

  test("a new song needs no reason and no date", async () => { await ok(bring("ann", { reason: "" })); await ok(bring("ann", { reason: "", serviceDate: "", title: "Another" }, "p2")); await ok(updateDoc(P("md"), v("md", "approved"))); });
  test("a song rests: under 4 weeks is closed, also when it is written another way", async () => {
    for (const d of ["2027-02-28", "2027-02-14", "2027-02-08", "2027-03-07", "2027-03-21"]) { await used(d); await no(bring("ann")); }
    await used("2027-02-14"); await no(bring("ann", { title: "BWANA, u sehemu yangu!" })); await no(bring("ann", { title: "  Bwana U Sehemu  Yangu " })); await used("2027-05-30", "2027-02-21"); await no(bring("ann"));
  });
  test("5 weeks: the reason must be written, and a date chosen", async () => { await used("2027-01-31"); await no(bring("ann", { reason: "" })); await no(bring("ann", { reason: "    ok   " })); await no(bring("ann", { serviceDate: "" })); await ok(bring("ann")); });
  test("5 weeks: one yes is enough, with the one place of that service", async () => { await used("2027-01-31"); await bring("ann"); await no(updateDoc(P("md"), v("md", "approved"))); await no(yes("tea", "approved", ["s_other"])); await ok(yes("tea")); });
  test("4 weeks: a teacher and the Music Director must both agree", async () => {
    await used("2027-02-07"); await no(bring("ann", { reason: "" })); await ok(bring("ann")); await no(yes("md")); await no(yes("tea")); await no(updateDoc(P("ann"), v("ann", "checked"))); await ok(updateDoc(P("tea"), v("tea", "checked"))); await no(yes("tea")); await no(yes("teb")); await no(updateDoc(P("md"), v("md", "approved"))); await ok(yes("md"));
    await bring("ben", {}, "p2"); await ok(updateDoc(P("md", "p2"), v("md", "checked"))); await no(yes("md", "approved", [K], D, {}, "p2")); await ok(yes("boss", "approved", [K], D, {}, "p2"));
  });
  test("4 weeks: it can be refused by one person", async () => { await used("2027-02-07"); await bring("ann"); await ok(updateDoc(P("tea"), v("tea", "declined"))); await no(yes("md")); });
  test("one repeated song in a service", async () => {
    await used("2026-12-06"); await used("2026-12-06", "", {}, "Neno Lako"); await bring("ann"); await bring("ben", { title: "Neno Lako" }, "p2"); await ok(yes("md")); await no(yes("md", "approved", [K, keyOf("Neno Lako")], D, {}, "p2")); await no(bring("ben", { title: "Neno Lako" }, "p3")); await ok(bring("ben", {}, "p4")); await ok(bring("ben", { title: "A new one", reason: "" }, "p5"));
    const set = (by, repeats) => setDoc(doc(as(by), "settings", "songRules"), { repeats, by, at: serverTimestamp() }); await no(set("tea", 2)); await no(set("md", 0)); await ok(set("md", 2)); await ok(bring("ben", { title: "Neno Lako" }, "p3")); await ok(yes("md", "approved", [K, keyOf("Neno Lako")], D, {}, "p2"));
  });
  test("only the Music Director or the Super Admin lets a closed song in, with a reason, for one day", async () => {
    await used("2027-02-21"); const pass = (by, p = {}) => updateDoc(doc(as(by), "songUse", K), { pass: { on: D, why: "It is Easter", by, byName: by, ...p }, by, at: serverTimestamp() });
    await no(pass("tea")); await no(pass("ann")); await no(pass("md", { why: "" })); await no(pass("md", { by: "boss" })); await ok(pass("md")); await no(bring("ann", { serviceDate: "2027-03-14" })); await no(bring("ann", { reason: "" })); await ok(bring("ann")); await ok(updateDoc(P("md"), v("md", "approved"))); await ok(updateDoc(P("md"), v("md", "added", { serviceTitle: "Easter", serviceOn: D })));
  });
  test("into another service: the rest is counted again", async () => { await used("2027-01-31"); await bring("ann"); await yes("md"); const add = (day, keys) => yes("md", "added", keys, day, { serviceTitle: "S", serviceOn: day }); await no(add("2027-02-14", [K])); await no(updateDoc(P("md"), v("md", "added", { serviceTitle: "S", serviceOn: "2027-03-14" }))); await ok(add("2027-03-14", [K])); await ok(updateDoc(P("md"), v("md", "approved", { serviceTitle: "", serviceOn: "" }))); });
  test("who writes the record of use", async () => {
    const w = (by, more = {}, key = K) => setDoc(doc(as(by), "songUse", key), { title: T, lastOn: D, prevOn: "", days: [D], by, at: serverTimestamp(), ...more }); await no(w("ann")); await no(w("md", {}, "s_wrong")); await no(w("md", { lastOn: "Sunday" })); await no(w("tea", { pass: { on: D, why: "It is Easter", by: "tea", byName: "tea" } })); await ok(w("tea")); await ok(w("md")); await ok(getDocs(collection(as("ann"), "songUse"))); await no(deleteDoc(doc(as("md"), "songUse", K))); await ok(deleteDoc(doc(as("boss"), "songUse", K))); await no(setDoc(doc(as("ann"), "repeatSlots", D), slot("ann")));
  });
  test("a stopped song is told to the leaders and the teachers", async () => {
    const id = u => u + "_" + D + "_" + K, A = (u, o = u) => doc(as(u), "repeatAlerts", id(o)), a = (u, more = {}) => ({ title: T, date: D, kind: "rest", lastOn: "2027-02-21", reason: "", memberUid: u, memberName: u, status: "blocked", at: serverTimestamp(), ...more });
    await no(setDoc(A("ann", "ben"), a("ann"))); await no(setDoc(A("ann"), a("ann", { status: "allowed" }))); await ok(setDoc(A("ann"), a("ann"))); await ok(getDoc(A("ann"))); await no(getDoc(A("ben", "ann"))); for (const u of ["tea", "md", "boss"]) await ok(getDocs(query(collection(as(u), "repeatAlerts"), where("status", "==", "blocked"))));
    const say = (u, status, answer) => updateDoc(A(u, "ann"), { status, answer, answeredBy: u, answeredByName: u, answeredAt: serverTimestamp() }); await no(say("tea", "allowed", "It is Easter")); await no(say("md", "allowed", "")); await ok(say("md", "allowed", "It is Easter")); await no(say("md", "refused", "")); await no(deleteDoc(A("ann")));
  });
  test("a worship leader's song for a day follows the same rest", async () => {
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "worshipDays", "d1"), { date: D, leaderUids: ["ann"], slots: [], songs: [] })); await used("2027-02-21"); await no(bring("ann", { dayId: "d1", part: "Praise" })); await used("2027-01-31"); await ok(bring("ann", { dayId: "d1", part: "Praise" })); await no(yes("md")); await ok(updateDoc(P("tea"), v("tea", "checked"))); await no(updateDoc(P("md"), v("md", "approved"))); await ok(yes("md"));
  });
});
