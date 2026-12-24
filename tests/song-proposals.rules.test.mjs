import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";

/* The same promises must hold in the rules that are live now and in the newer set. */
for (const [label, file] of [["live", "firestore.rules.live"], ["proposed", "firestore.rules.proposed"]]) describe(label + " rules: song proposals", () => {
  let env;
  const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const song = (uid, more = {}) => ({ memberUid: uid, memberName: uid, songId: "", title: "Bwana U Sehemu Yangu", artist: "", language: "Kiswahili", key: "G", link: "", lyrics: "", reason: "", serviceDate: "2026-12-27", status: "pending", createdAt: serverTimestamp(), ...more });
  const say = (uid, status, more = {}) => ({ status, reviewedBy: uid, reviewedByName: uid, reviewedAt: serverTimestamp(), ...more });
  const at = (uid, id) => doc(as(uid), "songProposals", id);
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-proposals-" + label, firestore: { rules: readFileSync(file, "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async c => {
      const db = c.firestore();
      for (const [uid, role, status] of [["admin", "admin", "active"], ["teacher", "member", "active"], ["oldteacher", "member", "inactive"], ["ann", "member", "active"], ["ben", "member", "active"], ["newbie", "member", "pending"]]) await setDoc(doc(db, "users", uid), { displayName: uid, role, status, memberTypes: [] });
      await setDoc(doc(db, "settings", "songProposals"), { teacherUids: ["teacher", "oldteacher"], teacherNames: ["Teacher", "Old"] });
      for (const [id, uid, status] of [["p", "ann", "pending"], ["ok", "ann", "approved"], ["in", "ann", "added"], ["no", "ann", "declined"], ["own", "teacher", "pending"]]) await setDoc(doc(db, "songProposals", id), { ...song(uid), createdAt: new Date(), status });
    });
  });

  test("an active member can propose; a pending or signed-out person cannot", async () => {
    await assertSucceeds(addDoc(collection(as("ann"), "songProposals"), song("ann")));
    await assertFails(addDoc(collection(as("newbie"), "songProposals"), song("newbie")));
    await assertFails(addDoc(collection(env.unauthenticatedContext().firestore(), "songProposals"), song("ann")));
  });
  test("a member cannot propose as someone else, already approved, or with bad content", async () => {
    const c = collection(as("ann"), "songProposals");
    await assertFails(addDoc(c, song("ben")));
    await assertFails(addDoc(c, song("ann", { status: "approved" })));
    await assertFails(addDoc(c, song("ann", { title: "" })));
    await assertFails(addDoc(c, song("ann", { link: "javascript:alert(1)" })));
    await assertFails(addDoc(c, song("ann", { lyrics: "x".repeat(12001) })));
    await assertFails(addDoc(c, song("ann", { serviceDate: "Sunday" })));
    await assertFails(addDoc(c, song("ann", { reviewedBy: "admin" })));
  });
  test("members see only their own; reviewers see all", async () => {
    await assertSucceeds(getDocs(query(collection(as("ann"), "songProposals"), where("memberUid", "==", "ann"))));
    await assertFails(getDoc(at("ben", "p")));
    await assertFails(getDocs(collection(as("ben"), "songProposals")));
    for (const u of ["admin", "teacher"]) await assertSucceeds(getDocs(query(collection(as(u), "songProposals"), orderBy("createdAt", "desc"), limit(300))));
    await assertFails(getDocs(collection(as("oldteacher"), "songProposals")));
  });
  test("a member cannot approve, even their own", async () => {
    await assertFails(updateDoc(at("ann", "p"), say("ann", "approved")));
    await assertFails(updateDoc(at("ben", "p"), say("ben", "approved")));
    await assertFails(updateDoc(at("oldteacher", "p"), say("oldteacher", "approved")));
  });
  test("an assigned teacher approves, adds and declines", async () => {
    await assertSucceeds(updateDoc(at("teacher", "p"), say("teacher", "approved", { reviewNote: "Good" })));
    await assertSucceeds(updateDoc(at("teacher", "p"), say("teacher", "added", { serviceTitle: "Sunday", serviceOn: "2026-12-27" })));
    await assertSucceeds(updateDoc(at("teacher", "ok"), say("teacher", "declined")));
    await assertSucceeds(updateDoc(at("teacher", "in"), say("teacher", "approved", { serviceTitle: "", serviceOn: "" })));
  });
  test("a teacher cannot decide their own song, sign as someone else, or change the song", async () => {
    await assertFails(updateDoc(at("teacher", "own"), say("teacher", "approved")));
    await assertFails(updateDoc(at("teacher", "p"), say("admin", "approved")));
    await assertFails(updateDoc(at("teacher", "p"), say("teacher", "approved", { title: "Another song" })));
    await assertSucceeds(updateDoc(at("admin", "own"), say("admin", "approved")));
  });
  test("a waiting or declined song cannot go straight into a service", async () => {
    await assertFails(updateDoc(at("teacher", "p"), say("teacher", "added")));
    await assertFails(updateDoc(at("teacher", "no"), say("teacher", "added")));
  });
  test("only a waiting proposal can be withdrawn, and only by its owner", async () => {
    await assertFails(deleteDoc(at("ben", "p")));
    await assertFails(deleteDoc(at("ann", "ok")));
    await assertSucceeds(deleteDoc(at("ann", "p")));
  });
  test("only the lead chooses who may approve", async () => {
    const v = uid => ({ teacherUids: [uid], teacherNames: [uid], updatedAt: serverTimestamp(), updatedBy: uid });
    await assertFails(setDoc(doc(as("ann"), "settings", "songProposals"), v("ann")));
    await assertFails(setDoc(doc(as("teacher"), "settings", "songProposals"), v("teacher")));
    await assertSucceeds(setDoc(doc(as("admin"), "settings", "songProposals"), v("admin")));
    await assertSucceeds(getDoc(doc(as("ann"), "settings", "songProposals")));
  });
  test("roles and songs stay protected", async () => {
    await assertFails(updateDoc(doc(as("ann"), "users", "ann"), { role: "admin" }));
    await assertFails(updateDoc(doc(as("teacher"), "users", "ann"), { status: "inactive" }));
    await assertFails(setDoc(doc(as("teacher"), "songs", "s1"), { title: "x", status: "approved" }));
  });
});
