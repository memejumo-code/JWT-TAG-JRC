import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { initializeApp as initializeClientApp, deleteApp as deleteClientApp } from "firebase/app";
import { initializeApp as initializeAdminApp, deleteApp as deleteAdminApp } from "firebase-admin/app";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import { connectFirestoreEmulator, doc, getDoc, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";

const PROJECT_ID = "jwt-tag-jrc-functions-tests";
const apps = [];
let adminApp;
let adminDb;

async function client(label) {
  const app = initializeClientApp({
    apiKey: "demo-api-key", authDomain: "localhost", projectId: PROJECT_ID,
    appId: "1:123456789:web:jwtpractice"
  }, "practice-test-" + label + "-" + Date.now() + "-" + Math.random());
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const functions = getFunctions(app, "africa-south1");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  return { app, auth, db, functions, uid: null };
}

async function actor(label, profile) {
  const user = await client(label);
  const credential = await createUserWithEmailAndPassword(
    user.auth, label + "-" + Date.now() + "@example.test", "TestPassword123!"
  );
  user.uid = credential.user.uid;
  await adminDb.collection("users").doc(user.uid).set(profile);
  return user;
}

const call = (user, name) => httpsCallable(user.functions, name);
const seed = work => work(adminDb);
const start = (member, role = "alto", songId = "approved-song") =>
  call(member, "startPersonalPractice")({ songId, songTitle: "Grace", role });

before(async () => {
  adminApp = initializeAdminApp({ projectId: PROJECT_ID }, "practice-test-admin");
  adminDb = getAdminFirestore(adminApp);
});

after(async () => {
  for (const app of apps) {
    try { await signOut(getAuth(app)); } catch {}
    await deleteClientApp(app);
  }
  await deleteAdminApp(adminApp);
});

test("practice start enforces authentication, active membership, assigned roles and approved songs", async () => {
  const member = await actor("member", {
    role: "member", status: "active", displayName: "Singer",
    memberTypes: ["vocalist"], practicePart: "alto"
  });
  const inactive = await actor("inactive", { role: "member", status: "pending", memberTypes: ["vocalist"] });
  const anonymous = await client("anonymous");
  await seed(async db => {
    await db.doc("songs/approved-song").set({ title: "Grace", status: "approved" });
    await db.doc("songs/draft-song").set({ title: "Draft", status: "draft" });
  });
  await assert.rejects(start(anonymous), e => e.code === "functions/unauthenticated");
  await assert.rejects(start(inactive, "vocalist"), e => e.code === "functions/permission-denied");
  await assert.rejects(start(member, "drums"), e => e.code === "functions/permission-denied");
  await assert.rejects(start(member, "alto", "draft-song"), e => e.code === "functions/failed-precondition");
  await assert.rejects(start(member, "alto", "missing-song"), e => e.code === "functions/failed-precondition");
  const byPart = await start(member, "alto");
  const byType = await start(member, "vocalist");
  assert.equal(byPart.data.started, true);
  assert.equal(byType.data.started, true);
  assert.notEqual(byPart.data.sessionId, byType.data.sessionId);
});

test("members can read only their own private practice sessions", async () => {
  const owner = await actor("session-owner", { role: "member", status: "active", practicePart: "alto" });
  const other = await actor("session-other", { role: "member", status: "active", practicePart: "alto" });
  await seed(db => db.doc("songs/approved-song").set({ title: "Grace", status: "approved" }));
  const sessionId = (await start(owner)).data.sessionId;
  assert.equal((await getDoc(doc(owner.db, "personalPracticeSessions", owner.uid, "sessions", sessionId))).exists(), true);
  await assert.rejects(
    getDoc(doc(other.db, "personalPracticeSessions", owner.uid, "sessions", sessionId)),
    e => e.code === "permission-denied"
  );
});

test("completion awards exactly two points once, records activity and notifies assigned practice-part teacher", async () => {
  const md = await actor("director", { role: "music_director", status: "active", displayName: "Director" });
  const member = await actor("practising-member", {
    role: "member", status: "active", displayName: "Member", memberTypes: [], practicePart: "alto"
  });
  const teacher = await actor("teacher", { role: "member", status: "active", displayName: "Teacher" });
  const suspended = await actor("suspended-teacher", { role: "member", status: "active" });
  const unassigned = await actor("other-teacher", { role: "member", status: "active" });
  await seed(async db => {
    await db.doc("songs/approved-song").set({ title: "Grace", status: "approved" });
    await db.doc("jwtTeachers/" + teacher.uid).set({ status: "active" });
    await db.doc("jwtTeachers/" + suspended.uid).set({ status: "suspended" });
    await db.doc("rehearsalProgrammes/programme").set({ status: "published" });
    await db.doc("rehearsalProgrammes/programme/tasks/alto-task").set({
      assignedRoles: ["alto"], assignedMemberUids: [],
      assignedTeacherUids: [teacher.uid, suspended.uid, unassigned.uid]
    });
  });
  const sessionId = (await start(member)).data.sessionId;
  const first = await call(member, "finishPersonalPractice")({ sessionId });
  const retry = await call(member, "finishPersonalPractice")({ sessionId });
  assert.equal(first.data.completed, true);
  assert.equal(first.data.pointsAwarded, 2);
  assert.equal(first.data.notified, 2);
  assert.equal(retry.data.completed, true);
  assert.equal(retry.data.pointsAwarded, 0);
  assert.equal(retry.data.notified, 0);
  await seed(async db => {
    const [session, ledger, activity, balance, mdNotice, teacherNotice, suspendedNotice, unassignedNotice] = await Promise.all([
      db.doc("personalPracticeSessions/" + member.uid + "/sessions/" + sessionId).get(),
      db.collection("jwtPoints").doc(member.uid).collection("events").get(),
      db.collection("memberActivity").doc(member.uid).collection("events").get(),
      db.doc("jwtPoints/" + member.uid).get(),
      db.doc("notifications/" + md.uid + "/items/practice_" + sessionId).get(),
      db.doc("notifications/" + teacher.uid + "/items/practice_" + sessionId).get(),
      db.doc("notifications/" + suspended.uid + "/items/practice_" + sessionId).get(),
      db.doc("notifications/" + unassigned.uid + "/items/practice_" + sessionId).get()
    ]);
    assert.equal(session.data().status, "completed");
    assert.equal(ledger.size, 1);
    assert.equal(ledger.docs[0].data().points, 2);
    assert.equal(balance.data().totalPoints, 2);
    assert.equal(activity.size, 1);
    assert.equal(activity.docs[0].data().visibility, "leadership_summary");
    assert.equal(mdNotice.exists, true);
    assert.equal(teacherNotice.exists, true);
    assert.equal(suspendedNotice.exists, false);
    assert.equal(unassignedNotice.exists, false);
  });
});

test("invalid and another member's session cannot be completed", async () => {
  const owner = await actor("completion-owner", { role: "member", status: "active", practicePart: "alto" });
  const other = await actor("completion-other", { role: "member", status: "active", practicePart: "alto" });
  await seed(db => db.doc("songs/approved-song").set({ title: "Grace", status: "approved" }));
  const otherSessionId = (await start(other)).data.sessionId;
  await assert.rejects(call(owner, "finishPersonalPractice")({ sessionId: "missing" }), e => e.code === "functions/not-found");
  await assert.rejects(call(owner, "finishPersonalPractice")({ sessionId: otherSessionId }), e => e.code === "functions/not-found");
});

test("malformed notification routing cannot undo a completed practice session", async () => {
  const member = await actor("notification-failure-member", {
    role: "member", status: "active", displayName: "Member", practicePart: "alto"
  });
  await seed(async db => {
    await db.doc("songs/approved-song").set({ title: "Grace", status: "approved" });
    await db.doc("rehearsalProgrammes/malformed-assignment").set({ status: "published" });
    await db.doc("rehearsalProgrammes/malformed-assignment/tasks/bad-teacher").set({
      assignedRoles: ["alto"], assignedMemberUids: [], assignedTeacherUids: ["bad/teacher/path"]
    });
  });
  const sessionId = (await start(member)).data.sessionId;
  const result = await call(member, "finishPersonalPractice")({ sessionId });
  assert.equal(result.data.completed, true);
  assert.equal(result.data.pointsAwarded, 2);
  // Other valid leadership recipients may still be notified; the malformed teacher route must not block completion.
  const session = await adminDb.doc("personalPracticeSessions/" + member.uid + "/sessions/" + sessionId).get();
  assert.equal(session.data().status, "completed");
});

test("teacher summaries include assigned practicePart and memberTypes, while private recording data stays hidden", async () => {
  const md = await actor("summary-director", { role: "music_director", status: "active" });
  const teacher = await actor("summary-teacher", { role: "member", status: "active" });
  const noAssignments = await actor("summary-unassigned-teacher", { role: "member", status: "active" });
  const practicePartMember = await actor("practice-part-member", {
    role: "member", status: "active", displayName: "Practice Part", practicePart: "practicePartOnlyTest"
  });
  const ministryMember = await actor("member-type-member", {
    role: "member", status: "active", displayName: "Member Type", memberTypes: ["memberTypeOnlyTest"]
  });
  const recordingMarker = "private-voice-recording-must-not-appear";
  await seed(async db => {
    await db.doc("jwtTeachers/" + teacher.uid).set({ status: "active" });
    await db.doc("jwtTeachers/" + noAssignments.uid).set({ status: "active" });
    await db.doc("rehearsalProgrammes/summary-programme").set({ status: "published" });
    await db.doc("rehearsalProgrammes/summary-programme/tasks/part-task").set({
      assignedRoles: ["practicePartOnlyTest"], assignedMemberUids: [], assignedTeacherUids: [teacher.uid]
    });
    await db.doc("rehearsalProgrammes/summary-programme/tasks/type-task").set({
      assignedRoles: ["memberTypeOnlyTest"], assignedMemberUids: [], assignedTeacherUids: [teacher.uid]
    });
    await db.doc("memberActivity/" + practicePartMember.uid + "/events/part-event").set({
      eventType: "personal_practice_completed", visibility: "leadership_summary",
      durationSeconds: 90, role: "practicePartOnlyTest", occurredAt: new Date(), recordingUrl: recordingMarker
    });
    await db.doc("memberActivity/" + ministryMember.uid + "/events/type-event").set({
      eventType: "personal_practice_completed", visibility: "leadership_summary",
      durationSeconds: 120, role: "memberTypeOnlyTest", occurredAt: new Date()
    });
    await db.doc("personalVoiceRecordings/" + practicePartMember.uid + "/items/private-recording").set({
      audioUrl: recordingMarker, transcript: recordingMarker
    });
  });
  const teacherSummary = await call(teacher, "getPracticeActivitySummary")({});
  assert.equal(teacherSummary.data.scope, "assigned_teacher");
  assert.deepEqual(teacherSummary.data.members.map(m => m.uid).sort(), [practicePartMember.uid, ministryMember.uid].sort());
  const emptySummary = await call(noAssignments, "getPracticeActivitySummary")({});
  assert.deepEqual(emptySummary.data.members, []);
  const leadershipSummary = await call(md, "getPracticeActivitySummary")({});
  assert.equal(leadershipSummary.data.scope, "leadership");
  assert.equal(JSON.stringify(teacherSummary.data).includes(recordingMarker), false);
  assert.equal(JSON.stringify(leadershipSummary.data).includes(recordingMarker), false);
});
