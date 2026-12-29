import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";

// The writes are the same as in assets/js/jwt-sound-review.js.
describe("the review after a service", () => {
  let env; const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const people = [["boss", "super_admin", []], ["md", "music_director", []], ["adm", "admin", []], ["snd", "member", ["sound_engineer"]], ["old", "member", ["sound_engineer"], "suspended"], ["med", "member", ["media"]], ["pro", "member", ["projector_operator"]], ["tea", "member", ["teacher"]], ["ann", "member", ["vocalist"]]];
  const v = (by, more = {}) => ({ date: "2026-12-27", title: "Sunday service", good: "The church sang", items: [{ w: "drums", what: "Faster", do: "Click", uids: ["ann"], sure: true }], by, byName: by, at: serverTimestamp(), ...more }), at = (u, id = "d1") => doc(as(u), "serviceReviews", id), list = u => getDocs(query(collection(as(u), "serviceReviews"), orderBy("date", "desc"), limit(12)));
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-sound", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role, memberTypes, status = "active"] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes }); await setDoc(doc(f, "serviceReviews", "d1"), { ...v("md"), at: new Date() }); }); });

  test("the Music Director, the sound engineer and the Super Admin read it, nobody else", async () => {
    for (const x of ["md", "snd", "boss"]) { await ok(getDoc(at(x))); await ok(list(x)); }
    for (const x of ["adm", "old", "med", "pro", "tea", "ann"]) { await no(getDoc(at(x))); await no(list(x)); }
  });
  test("only the Music Director and the Super Admin write it", async () => {
    for (const x of ["md", "boss"]) { await ok(setDoc(at(x, "n" + x), v(x))); await ok(setDoc(at(x), { items: [], at: serverTimestamp() }, { merge: true })); }
    for (const x of ["snd", "adm", "old", "med", "pro", "tea", "ann"]) { await no(setDoc(at(x, "n" + x), v(x))); await no(setDoc(at(x), { items: [], at: serverTimestamp() }, { merge: true })); await no(deleteDoc(at(x))); }
    await no(setDoc(at("md", "x"), v("md", { extra: 1 }))); await no(setDoc(at("md", "x"), v("md", { date: "soon" }))); await no(setDoc(at("md", "x"), v("md", { items: Array(41).fill({ w: "all" }) }))); await ok(deleteDoc(at("md")));
  });
});
