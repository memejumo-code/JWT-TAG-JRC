import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

// The writes are the same as in assets/js/jwt-notice.js.
describe("messages for the team, and versions", () => {
  let env; const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const people = [["boss", "super_admin", "active"], ["md", "music_director", "active"], ["adm", "admin", "active"], ["ann", "member", "active"], ["ben", "member", "active"], ["new", "member", "pending"]];
  const note = (by, more = {}) => ({ kind: "song", title: "New song", text: "Key G", href: "member-dashboard.html#songs", by, byName: by, at: serverTimestamp(), ...more });
  const tell = (by, more, id = "song-1") => setDoc(doc(as(by), "notices", id), note(by, more));
  const use = (by, person, more = {}) => setDoc(doc(as(by), "appUse", person), { name: person, at: serverTimestamp(), devices: { phone: { news: "2026-12-27e", app: "", at: 1 } }, ...more }, { merge: true });
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-notices", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role, status] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes: [] }); }); });

  test("leaders write to the team and every active member reads", async () => {
    for (const x of ["boss", "md", "adm"]) { await ok(tell(x, {}, "n-" + x)); await ok(addDoc(collection(as(x), "notices"), note(x, { kind: "notice", href: "" }))); }
    for (const x of ["boss", "md", "ann", "ben"]) await ok(getDocs(query(collection(as(x), "notices"), orderBy("at", "desc"), limit(40))));
    await no(getDocs(collection(as("new"), "notices"))); await no(getDocs(collection(env.unauthenticatedContext().firestore(), "notices")));
  });
  test("members cannot write, change or remove a team message", async () => {
    await tell("md"); for (const x of ["ann", "new"]) { await no(tell(x, {}, "x")); await no(deleteDoc(doc(as(x), "notices", "song-1"))); await no(updateDoc(doc(as(x), "notices", "song-1"), { text: "Other" })); }
  });
  test("a team message cannot be false or lead outside JWT", async () => {
    await no(tell("md", { by: "boss" })); await no(tell("md", { title: "" })); await no(tell("md", { title: "x".repeat(81) })); await no(tell("md", { text: "x".repeat(401) })); await no(tell("md", { kind: "other" })); await no(tell("md", { extra: 1 }));
    for (const href of ["https://bad.example/a.html", "//bad.example/a.html?x=1", "javascript:alert(1)"]) await no(tell("md", { href }));
  });
  test("a leader removes the own message, the Super Admin any", async () => { await tell("md"); await no(deleteDoc(doc(as("adm"), "notices", "song-1"))); await ok(deleteDoc(doc(as("md"), "notices", "song-1"))); await tell("md"); await ok(deleteDoc(doc(as("boss"), "notices", "song-1"))); });
  test("a device writes only its own version, and only the Super Admin sees all", async () => {
    await ok(use("ann", "ann")); await ok(use("ann", "ann", { devices: { app: { news: "a", app: "1.9.0", at: 2 } } })); await ok(setDoc(doc(as("ann"), "appUse", "ann"), { name: "ann", welcome: 1, at: serverTimestamp() }, { merge: true })); await ok(getDoc(doc(as("ann"), "appUse", "ann"))); await ok(getDoc(doc(as("ben"), "appUse", "ben")));
    await no(use("ben", "ann")); await no(use("new", "new")); await no(use("ann", "ann", { role: "super_admin" })); await no(use("ann", "ann", { devices: { car: {} } }));
    await ok(getDocs(collection(as("boss"), "appUse"))); for (const x of ["md", "adm", "ben"]) { await no(getDocs(collection(as(x), "appUse"))); await no(getDoc(doc(as(x), "appUse", "ann"))); }
  });
  test("a reminder reaches one person, who marks it as read", async () => {
    const r = await ok(addDoc(collection(as("boss"), "notifications", "ann", "items"), { title: "Please update", message: "New", kind: "update", news: "2026-12-27e", read: false, createdAt: serverTimestamp() }));
    await ok(updateDoc(doc(as("ann"), "notifications", "ann", "items", r.id), { read: true, readAt: serverTimestamp() })); await no(getDocs(collection(as("ben"), "notifications", "ann", "items"))); await no(getDocs(collection(as("boss"), "notifications", "ann", "items"))); await no(updateDoc(doc(as("boss"), "notifications", "ann", "items", r.id), { title: "Changed" })); await no(getDoc(doc(as("boss"), "notifications", "ann", "items", r.id))); await no(addDoc(collection(as("ann"), "notifications", "ben", "items"), { title: "x", message: "", read: false, createdAt: serverTimestamp() }));
  });
});
