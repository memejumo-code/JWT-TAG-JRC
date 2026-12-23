import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut
} from "firebase/auth";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { doc, setDoc } from "firebase/firestore";

const PROJECT_ID = "jwt-tag-jrc-functions-tests";
const AUTH_URL = "http://127.0.0.1:9099";
let testEnv;
const apps = [];

async function makeActor(label, profile) {
  const app = initializeApp({
    apiKey: "demo-api-key", authDomain: "localhost", projectId: PROJECT_ID,
    appId: "1:123456789:web:jwtteachertest"
  }, "teacher-test-" + label + "-" + Date.now() + "-" + Math.random());
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, AUTH_URL, { disableWarnings: true });
  const credential = await createUserWithEmailAndPassword(
    auth, label + "-" + Date.now() + "@example.test", "TestPassword123!"
  );
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users", credential.user.uid), profile);
  });
  const functions = getFunctions(app, "africa-south1");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  return { app, auth, uid: credential.user.uid, functions };
}

const call = (actor, name) => httpsCallable(actor.functions, name);

before(async () => {
  testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID });
});

after(async () => {
  for (const app of apps) {
    try { await signOut(getAuth(app)); } catch {}
    await deleteApp(app);
  }
  await testEnv.cleanup();
});

test("only the Music Director can appoint, suspend, remove and reinstate a JWT teacher", async () => {
  const md = await makeActor("md", { role: "music_director", status: "active" });
  const member = await makeActor("member", { role: "member", status: "active", displayName: "JWT Teacher" });
  const admin = await makeActor("admin", { role: "admin", status: "active" });
  const superAdmin = await makeActor("super", { role: "super_admin", status: "active" });

  for (const actor of [admin, superAdmin, member]) {
    await assert.rejects(
      call(actor, "manageJwtTeacher")({ targetUid: member.uid, operation: "appoint" }),
      error => error.code === "functions/permission-denied"
    );
  }

  const appoint = await call(md, "manageJwtTeacher")({
    targetUid: member.uid, operation: "appoint"
  });
  assert.equal(appoint.data.status, "active");

  const suspend = await call(md, "manageJwtTeacher")({
    targetUid: member.uid, operation: "suspend", reason: "Temporary leave"
  });
  assert.equal(suspend.data.status, "suspended");

  const remove = await call(md, "manageJwtTeacher")({
    targetUid: member.uid, operation: "remove", reason: "Appointment ended"
  });
  assert.equal(remove.data.status, "removed");

  const reinstate = await call(md, "manageJwtTeacher")({
    targetUid: member.uid, operation: "reinstate"
  });
  assert.equal(reinstate.data.status, "active");

  let state;
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    const current = await db.doc("jwtTeachers/" + member.uid).get();
    const publicRecord = await db.doc("jwtTeacherPublic/" + member.uid).get();
    const history = await db.collection("jwtTeacherHistory").doc(member.uid).collection("events").get();
    state = {
      exists: current.exists,
      document: current.exists ? current.data() : null,
      publicIsTeacher: publicRecord.exists
        ? publicRecord.data().isTeacher
        : false,
      events: history.size
    };
  });

  assert.equal(state.exists, true, JSON.stringify(state));
  assert.equal(state.document?.status, "active", JSON.stringify(state));
  assert.equal(state.publicIsTeacher, true, JSON.stringify(state));
  assert.equal(state.events, 4);
});

test("teacher appointment rejects privileged accounts and invalid transitions", async () => {
  const md = await makeActor("md", { role: "music_director", status: "active" });
  const admin = await makeActor("admin-target", { role: "admin", status: "active" });
  await assert.rejects(
    call(md, "manageJwtTeacher")({ targetUid: admin.uid, operation: "appoint" }),
    error => error.code === "functions/failed-precondition"
  );
});

test("programme creation rejects an assigned assessor without an active teacher appointment", async () => {
  const md = await makeActor("md", { role: "music_director", status: "active" });
  const member = await makeActor("member", {
    role: "member", status: "active", displayName: "Member", memberTypes: ["vocalist"]
  });
  await assert.rejects(
    call(md, "createGeneralRehearsalProgramme")({
      title: "Sunday rehearsal",
      tasks: [{
        title: "Vocal practice",
        assignedRoles: ["vocalist"],
        assignedTeacherUids: [member.uid]
      }]
    }),
    error => error.code === "functions/failed-precondition"
  );
});

test("only an active assigned teacher or the Music Director can assess a submission", async () => {
  const md = await makeActor("md", { role: "music_director", status: "active" });
  const teacher = await makeActor("teacher", { role: "member", status: "active", displayName: "Teacher" });
  const otherTeacher = await makeActor("other-teacher", { role: "member", status: "active" });
  const member = await makeActor("student", { role: "member", status: "active", displayName: "Student", memberTypes: ["vocalist"] });
  const outsider = await makeActor("outsider", { role: "member", status: "active", displayName: "Outsider", memberTypes: ["instrumentalist"] });
  const programmeId = "programme-test";
  const taskId = "task-test";

  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "jwtTeachers", teacher.uid), { uid: teacher.uid, status: "active" });
    await setDoc(doc(db, "jwtTeachers", otherTeacher.uid), { uid: otherTeacher.uid, status: "suspended" });
    await setDoc(doc(db, "rehearsalProgrammes", programmeId), { status: "published" });
    await setDoc(doc(db, "rehearsalProgrammes", programmeId, "tasks", taskId), {
      assignedTeacherUids: [teacher.uid, otherTeacher.uid], assignedMemberUids: [], assignedRoles: ["vocalist"]
    });
    await setDoc(doc(db, "rehearsalProgrammes", programmeId, "tasks", taskId, "submissions", member.uid), {
      memberUid: member.uid, status: "submitted", note: "Ready for assessment"
    });
    await setDoc(doc(db, "rehearsalProgrammes", programmeId, "tasks", taskId, "submissions", outsider.uid), {
      memberUid: outsider.uid, status: "submitted", note: "Not assigned to this task"
    });
  });

  const args = {
    programmeId, taskId, memberUid: member.uid, status: "completed", rating: 4, feedback: "Good work"
  };
  await assert.rejects(
    call(teacher, "assessGeneralRehearsalTask")({ ...args, rating: 6 }),
    error => error.code === "functions/invalid-argument"
  );
  await assert.rejects(
    call(otherTeacher, "assessGeneralRehearsalTask")(args),
    error => error.code === "functions/permission-denied"
  );
  await assert.rejects(
    call(member, "assessGeneralRehearsalTask")(args),
    error => error.code === "functions/permission-denied"
  );
  await assert.rejects(
    call(teacher, "assessGeneralRehearsalTask")({ ...args, memberUid: outsider.uid }),
    error => error.code === "functions/permission-denied"
  );
  const result = await call(teacher, "assessGeneralRehearsalTask")(args);
  assert.equal(result.data.status, "completed");

  let awardedState;
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    const balance = await db.doc("jwtPoints/" + member.uid).get();
    const ledger = await db.doc("jwtPoints/" + member.uid + "/events/task_completed_" + programmeId + "_" + taskId).get();
    const notices = await db.collection("notifications").doc(member.uid).collection("items").get();
    awardedState = {
      totalPoints: balance.exists ? balance.data().totalPoints : 0,
      ledgerExists: ledger.exists,
      ledgerPoints: ledger.exists ? ledger.data().points : 0,
      assessmentNoticeCount: notices.docs.filter(d => d.data().type === "assessment_completed").length
    };
  });
  assert.equal(awardedState.totalPoints, 10, JSON.stringify(awardedState));
  assert.equal(awardedState.ledgerExists, true, JSON.stringify(awardedState));
  assert.equal(awardedState.ledgerPoints, 10, JSON.stringify(awardedState));
  assert.equal(awardedState.assessmentNoticeCount, 1, JSON.stringify(awardedState));

  // The MD retains independent authority even when not listed as an assigned teacher.
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "rehearsalProgrammes", programmeId, "tasks", taskId, "submissions", member.uid), {
      memberUid: member.uid, status: "submitted", note: "Second submission"
    });
  });
  const mdResult = await call(md, "assessGeneralRehearsalTask")({
    ...args, status: "revision", rating: 3, feedback: "Please practise this section again"
  });
  assert.equal(mdResult.data.status, "revision");
});
