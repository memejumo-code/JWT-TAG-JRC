import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from "firebase/firestore";

// The writes are the same as in assets/js/jwt-changes.js.
describe("requests to change people", () => {
  let env; const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const old = () => Timestamp.fromMillis(Date.now() - 61 * 60000), fresh = () => Timestamp.fromMillis(Date.now() - 5 * 60000);
  const people = [["boss", "super_admin", "active"], ["md", "music_director", "active"], ["md2", "music_director", "active"], ["adm", "admin", "active"], ["ann", "member", "active"], ["ben", "member", "active"], ["new", "member", "pending"]];
  const ask = (by, target, kind, change, more = {}) => ({ kind, targetUid: target, targetName: target, change, note: "", byUid: by, byName: by, status: "waiting", createdAt: serverTimestamp(), ...more });
  const seed = (id, r) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "changeRequests", id), r));
  function answer(by, id, target, kind, change, { yes = true, link = true } = {}) {
    const db = as(by), w = writeBatch(db), { teacher, ...user } = change, L = link ? { lastRequest: id } : {};
    if (yes) {
      if (Object.keys(user).length) w.update(doc(db, "users", target), { ...user, ...L, ...(user.role ? { roleUpdatedAt: serverTimestamp(), roleUpdatedBy: by } : {}), ...(kind === "accept" ? { approvedAt: new Date().toISOString() } : {}) });
      if (teacher) {
        w.set(doc(db, "jwtTeachers", target), { status: teacher, reason: "", updatedAt: serverTimestamp(), updatedBy: by, ...L, ...(teacher === "active" ? { appointedAt: serverTimestamp(), appointedBy: by } : {}) }, { merge: true });
        w.set(doc(db, "jwtTeacherPublic", target), { displayName: target, status: teacher, isTeacher: teacher === "active", ...L }, { merge: true });
        w.set(doc(collection(db, "jwtTeacherHistory", target, "events")), { operation: "appoint", resultingStatus: teacher, reason: "", actorUid: by, occurredAt: serverTimestamp(), createdAt: serverTimestamp() });
      }
      w.set(doc(collection(db, "auditLogs")), { actorUid: by, action: "MEMBER_" + kind.toUpperCase(), target: "users/" + target, details: { name: target, byName: by, words: "" }, createdAt: serverTimestamp() });
      w.set(doc(collection(db, "notifications", target, "items")), { title: "t", message: "m", read: false, createdAt: serverTimestamp() });
    }
    w.update(doc(db, "changeRequests", id), { status: yes ? "done" : "declined", decidedByUid: by, decidedByName: by, decidedAt: serverTimestamp(), answer: "" });
    return w.commit();
  }
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-changes", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role, status] of people) await setDoc(doc(f, "users", id), { displayName: id, email: id + "@example.com", role, status, memberTypes: [] }); }); });

  test("the Super Admin changes people at once, several together", async () => {
    const db = as("boss"), w = writeBatch(db);
    for (const id of ["ann", "ben", "new"]) { w.update(doc(db, "users", id), { status: "active", memberTypes: ["vocalist", "media"] }); w.set(doc(collection(db, "auditLogs")), { actorUid: "boss", action: "MEMBER_ROLES", target: "users/" + id, details: {}, createdAt: serverTimestamp() }); w.set(doc(collection(db, "notifications", id, "items")), { title: "t", message: "m", read: false, createdAt: serverTimestamp() }); }
    await ok(w.commit());
    await ok(updateDoc(doc(db, "users", "ann"), { role: "music_director", roleUpdatedAt: serverTimestamp(), roleUpdatedBy: "boss" }));
    await ok(setDoc(doc(db, "jwtTeachers", "ben"), { status: "active" }, { merge: true })); await ok(setDoc(doc(db, "jwtTeacherPublic", "ben"), { status: "active", isTeacher: true }, { merge: true }));
  });
  test("leaders cannot change people by themselves", async () => {
    for (const by of ["md", "adm"]) { const db = as(by); await no(updateDoc(doc(db, "users", "new"), { status: "active" })); await no(updateDoc(doc(db, "users", "ann"), { memberTypes: ["teacher"] })); await no(updateDoc(doc(db, "users", "ann"), { status: "inactive" })); await no(deleteDoc(doc(db, "users", "ann"))); await no(updateDoc(doc(db, "users", by), { role: "super_admin" })); await no(setDoc(doc(db, "jwtTeachers", by), { status: "active" })); await no(setDoc(doc(db, "jwtTeachers", "ann"), { status: "boss" })); await ok(setDoc(doc(db, "jwtTeachers", "ann"), { status: "active" })); await ok(setDoc(doc(db, "jwtTeacherPublic", "ann"), { status: "active", isTeacher: true })); }
  });
  test("leaders ask, see and take back requests", async () => {
    const db = as("md"); let r;
    await ok(getDocs(query(collection(db, "changeRequests"), where("targetUid", "==", "new"), where("status", "==", "waiting"))));
    await ok(r = addDoc(collection(db, "changeRequests"), ask("md", "new", "accept", { status: "active", memberTypes: ["vocalist"] }))); r = await r;
    await ok(addDoc(collection(db, "changeRequests"), ask("md", "ann", "roles", { memberTypes: ["bassist"], practicePart: "bass", ministryLeadership: [], deviceType: "" })));
    await ok(addDoc(collection(db, "changeRequests"), ask("md", "ben", "teacher", { teacher: "active" })));
    await ok(getDocs(query(collection(as("adm"), "changeRequests"), orderBy("createdAt", "desc"), limit(60))));
    await no(updateDoc(r, { status: "done", decidedByUid: "md", decidedByName: "md", decidedAt: serverTimestamp(), answer: "" }));
    await no(updateDoc(r, { change: { role: "super_admin" } }));
    await ok(updateDoc(r, { status: "cancelled", decidedByUid: "md", decidedByName: "md", decidedAt: serverTimestamp(), answer: "" }));
  });
  test("a false request is refused", async () => {
    const c = by => collection(as(by), "changeRequests");
    await no(addDoc(c("md"), ask("adm", "ann", "remove", { status: "inactive" }))); await no(addDoc(c("md"), ask("md", "md", "level", { role: "super_admin" }))); await no(addDoc(c("md"), ask("md", "ann", "remove", { status: "inactive" }, { createdAt: old() }))); await no(addDoc(c("md"), ask("md", "ann", "remove", { status: "inactive" }, { status: "done" }))); await no(addDoc(c("md"), ask("md", "ann", "roles", { email: "x" }))); await no(addDoc(c("ann"), ask("ann", "ben", "remove", { status: "inactive" }))); await no(getDocs(c("ann")));
  });
  test("the Super Admin answers at once", async () => {
    await seed("a", ask("md", "new", "accept", { status: "active", memberTypes: ["vocalist"] }, { createdAt: fresh() })); await ok(answer("boss", "a", "new", "accept", { status: "active", memberTypes: ["vocalist"] }));
    await seed("b", ask("md", "ann", "level", { role: "music_director" }, { createdAt: fresh() })); await ok(answer("boss", "b", "ann", "level", { role: "music_director" }));
    await seed("c", ask("md", "ben", "teacher", { teacher: "active" }, { createdAt: fresh() })); await ok(answer("boss", "c", "ben", "teacher", { teacher: "active" }));
    await seed("d", ask("md", "ben", "remove", { status: "inactive" }, { createdAt: fresh() })); await ok(answer("boss", "d", "ben", "remove", { status: "inactive" }, { yes: false })); await no(answer("boss", "d", "ben", "remove", { status: "inactive" }));
  });
  test("another admin waits one hour", async () => {
    const x = { status: "active", memberTypes: ["vocalist"] };
    await seed("a", ask("md", "new", "accept", x, { createdAt: fresh() })); await no(answer("adm", "a", "new", "accept", x)); await no(answer("adm", "a", "new", "accept", x, { yes: false }));
    await seed("a", ask("md", "new", "accept", x, { createdAt: old() })); await no(answer("md", "a", "new", "accept", x)); await no(answer("ann", "a", "new", "accept", x)); await ok(answer("adm", "a", "new", "accept", x));
    await seed("b", ask("md", "ann", "remove", { status: "inactive" }, { createdAt: old() })); await ok(answer("md2", "b", "ann", "remove", { status: "inactive" }, { yes: false }));
    await seed("c", ask("md", "ben", "roles", { memberTypes: ["bassist"], practicePart: "bass", ministryLeadership: ["bassist"], deviceType: "" }, { createdAt: old() })); await ok(answer("adm", "c", "ben", "roles", { memberTypes: ["bassist"], practicePart: "bass", ministryLeadership: ["bassist"], deviceType: "" }));
    await seed("t", ask("md", "ben", "teacher", { teacher: "active" }, { createdAt: old() })); await ok(answer("adm", "t", "ben", "teacher", { teacher: "active" }));
  });
  test("another admin can do only what was asked, and never decides who is an admin", async () => {
    await seed("a", ask("md", "ann", "roles", { memberTypes: ["vocalist"] }, { createdAt: old() })); await no(answer("adm", "a", "ann", "roles", { memberTypes: ["teacher"] })); await no(answer("adm", "a", "ann", "roles", { memberTypes: ["vocalist"], status: "inactive" })); await no(answer("adm", "a", "ben", "roles", { memberTypes: ["vocalist"] })); await no(answer("adm", "a", "ann", "roles", { memberTypes: ["vocalist"] }, { link: false }));
    await seed("b", ask("md", "ann", "level", { role: "music_director" }, { createdAt: old() })); await no(answer("adm", "b", "ann", "level", { role: "music_director" }));
    await seed("c", ask("md", "adm", "remove", { status: "inactive" }, { createdAt: old() })); await no(answer("adm", "c", "adm", "remove", { status: "inactive" })); await no(answer("md2", "c", "adm", "remove", { status: "inactive" }));
    await seed("d", ask("md", "ann", "teacher", { teacher: "suspended" }, { createdAt: old() })); await no(answer("adm", "d", "ann", "teacher", { teacher: "active" }));
  });
  test("members correct their own name and read their own news", async () => {
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "notifications", "ann", "items", "n"), { title: "t", message: "m", read: false, createdAt: old() }));
    const db = as("ann"), n = doc(db, "notifications", "ann", "items", "n");
    await ok(updateDoc(doc(db, "users", "ann"), { displayName: "Ann" })); await no(updateDoc(doc(db, "users", "ann"), { displayName: "" })); await no(updateDoc(doc(db, "users", "ann"), { memberTypes: ["teacher"] })); await no(updateDoc(doc(db, "users", "ben"), { displayName: "x" })); await no(updateDoc(doc(as("new"), "users", "new"), { status: "active" }));
    await ok(getDocs(query(collection(db, "notifications", "ann", "items"), orderBy("createdAt", "desc"), limit(15)))); await ok(updateDoc(n, { read: true, readAt: serverTimestamp() })); await no(updateDoc(n, { title: "x" })); await no(getDocs(collection(as("ben"), "notifications", "ann", "items"))); await no(setDoc(doc(db, "notifications", "ann", "items", "z"), { title: "x" }));
    await ok(updateDoc(doc(as("md"), "users", "md"), { displayName: "Director" }));
  });
  test("the activity record cannot be changed", async () => {
    let e; const db = as("md"), c = collection(db, "auditLogs"); await ok(e = addDoc(c, { actorUid: "md", action: "SONG_CREATED", target: "songs/1", details: {}, createdAt: serverTimestamp() })); e = await e;
    await no(updateDoc(e, { action: "x" })); await no(deleteDoc(e)); await no(deleteDoc(doc(as("boss"), "auditLogs", e.id))); await no(addDoc(c, { actorUid: "boss", action: "x", target: "y", details: {}, createdAt: serverTimestamp() })); await ok(getDocs(query(c, orderBy("createdAt", "desc"), limit(30)))); await no(getDocs(collection(as("ann"), "auditLogs")));
  });
});
