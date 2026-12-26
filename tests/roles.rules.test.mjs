import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
describe("roles", () => {
  let env; const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore(), user = (by, id) => doc(as(by), "users", id);
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-roles", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role, status] of [["boss", "super_admin", "active"], ["boss2", "super_admin", "active"], ["md", "music_director", "active"], ["old", "admin", "active"], ["ann", "member", "active"], ["new", "member", "pending"], ["off", "super_admin", "inactive"]]) await setDoc(doc(f, "users", id), { displayName: id, email: id + "@example.com", role, status, memberTypes: [] }); await setDoc(doc(f, "songs", "s"), { status: "draft" }); }); });
  test("the Super Admin gives and takes every role", async () => { for (const [id, role] of [["ann", "music_director"], ["ann", "super_admin"], ["md", "member"], ["boss2", "member"], ["old", "music_director"]]) await assertSucceeds(updateDoc(user("boss", id), { role })); await assertSucceeds(deleteDoc(user("boss", "md"))); });
  test("a Super Admin cannot lock themselves out", async () => { await assertFails(updateDoc(user("boss", "boss"), { role: "member" })); await assertFails(updateDoc(user("boss", "boss"), { status: "inactive" })); await assertFails(deleteDoc(user("boss", "boss"))); await assertSucceeds(updateDoc(user("boss", "boss"), { displayName: "Boss" })); });
  // Changing people goes through a request: see changes.rules.test.mjs.
  for (const md of ["md", "old"]) test(md + ": keeps the ministry work, without changing people", async () => {
    await assertSucceeds(getDocs(collection(as(md), "users"))); await assertSucceeds(updateDoc(doc(as(md), "songs", "s"), { status: "approved" }));
    for (const c of ["events", "settings"]) await assertSucceeds(setDoc(doc(as(md), c, "x"), { a: 1 })); await assertSucceeds(setDoc(doc(as(md), "jwtTeacherHistory", "ann", "events", "e"), { a: 1 })); await assertSucceeds(getDocs(collection(as(md), "jwtTeacherHistory", "ann", "events")));
    await assertFails(updateDoc(user(md, "new"), { status: "active" })); await assertFails(updateDoc(user(md, "ann"), { role: "music_director" })); await assertFails(updateDoc(user(md, md), { role: "super_admin" })); await assertFails(updateDoc(user(md, "boss"), { status: "inactive" })); await assertFails(deleteDoc(user(md, "boss"))); await assertFails(setDoc(user(md, "fresh"), { role: "super_admin", status: "active" })); await assertFails(deleteDoc(user(md, "ann"))); });
  test("the Super Admin has the same reach as the Music Director", async () => { await assertSucceeds(getDocs(collection(as("boss"), "auditLogs"))); await assertSucceeds(updateDoc(doc(as("boss"), "songs", "s"), { title: "x" })); await assertSucceeds(updateDoc(user("boss", "new"), { status: "active" })); });
  test("members and switched off accounts get nothing more", async () => { for (const id of ["ann", "off", "new"]) { await assertFails(updateDoc(user(id, id), { role: "super_admin" })); await assertFails(getDocs(collection(as(id), "users"))); await assertFails(getDoc(doc(as(id), "auditLogs", "x"))); await assertFails(setDoc(doc(as(id), "songs", "z"), { a: 1 })); } });
});
