import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";

describe("days away", () => {
  let env; const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore(), D = (u, id = u) => doc(as(u), "awayDays", id);
  const people = [["boss", "super_admin"], ["md", "music_director"], ["adm", "admin"], ["keep", "team_admin"], ["tea", "member"], ["sec", "member"], ["film", "member"], ["dress", "member"], ["ann", "member"], ["ben", "member"], ["old", "member", "suspended"], ["wait", "member", "pending"]];
  const v = (u, more = {}) => ({ name: u, days: [{ from: "2027-01-15", to: "2027-01-25", why: "I travel" }], at: serverTimestamp(), ...more });
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-away", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore();
    for (const [id, role, status = "active"] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes: ["vocalist"] });
    await setDoc(doc(f, "jwtTeachers", "tea"), { status: "active" }); await setDoc(doc(f, "settings", "offices"), { cp1: "x", sec: "sec", media: "film", costume: "dress" }); await setDoc(doc(f, "settings", "away"), { open: true }); await setDoc(doc(f, "awayDays", "ann"), { ...v("ann"), at: new Date() }); }); });

  test("a member writes, reads and removes only the own days", async () => {
    await ok(setDoc(D("ben"), v("ben"))); await ok(getDoc(D("ben"))); await ok(setDoc(D("ben"), v("ben", { days: [] }))); await ok(deleteDoc(D("ben")));
    for (const x of ["ben", "tea", "md", "boss", "keep"]) { await no(setDoc(D(x, "ann"), v(x))); await no(deleteDoc(D(x, "ann"))); }
    for (const x of ["old", "wait"]) await no(setDoc(D(x), v(x)));
  });
  test("who plans people reads them, other members do not", async () => {
    for (const x of ["boss", "md", "adm", "keep", "tea", "sec", "film"]) { await ok(getDocs(collection(as(x), "awayDays"))); await ok(getDoc(D(x, "ann"))); }
    for (const x of ["ben", "dress", "old", "wait"]) { await no(getDocs(collection(as(x), "awayDays"))); await no(getDoc(D(x, "ann"))); }
  });
  test("closed: members and teachers write nothing, the Music Director and the Admins do. Only the Super Admin opens it", async () => {
    const S = u => doc(as(u), "settings", "away"), set = (u, open, more = {}) => setDoc(S(u), { open, by: u, at: serverTimestamp(), ...more });
    for (const x of ["md", "adm", "keep", "tea", "sec", "ann"]) await no(set(x, false)); for (const m of [{ open: "yes" }, { by: "md" }, { extra: 1 }]) await no(set("boss", false, m)); await ok(set("boss", false));
    for (const x of ["ann", "ben", "tea", "sec", "film"]) await no(setDoc(D(x), v(x))); for (const x of ["boss", "md", "adm", "keep"]) await ok(setDoc(D(x), v(x)));
    for (const x of ["ben", "tea"]) await ok(getDoc(S(x))); await no(deleteDoc(S("md")));
    await env.withSecurityRulesDisabled(async c => { await deleteDoc(doc(c.firestore(), "settings", "away")); }); await no(setDoc(D("ben"), v("ben"))); await ok(setDoc(D("md"), v("md")));
    await ok(set("boss", true)); await ok(setDoc(D("ben"), v("ben")));
  });
  test("only the known fields and sizes", async () => {
    for (const m of [{ extra: 1 }, { name: "x".repeat(81) }, { days: "all" }, { days: Array(21).fill("x") }, { at: new Date() }]) await no(setDoc(D("ben"), v("ben", m)));
    await no(setDoc(D("ben"), { name: "ben", days: [] }));
  });
});
