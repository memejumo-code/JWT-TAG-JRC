import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";

const PROJECT_ID = "jwt-tag-jrc-teacher-rules-tests";
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync("firestore.rules.proposed", "utf8") }
  });
});
after(async () => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const [uid, role] of [
      ["md", "music_director"], ["teacher", "member"],
      ["suspended", "member"], ["student", "member"], ["outsider", "member"], ["admin", "admin"]
    ]) {
      await setDoc(doc(db, "users", uid), { role, status: "active", memberTypes: [] });
    }
    await setDoc(doc(db, "jwtTeachers", "teacher"), { uid: "teacher", status: "active" });
    await setDoc(doc(db, "jwtTeacherPublic", "teacher"), { uid: "teacher", displayName: "Teacher", isTeacher: true });
    await setDoc(doc(db, "jwtTeachers", "suspended"), { uid: "suspended", status: "suspended" });
    await setDoc(doc(db, "jwtTeacherHistory", "teacher", "events", "event-1"), {
      teacherUid: "teacher", operation: "appoint"
    });
    await setDoc(doc(db, "jwtTeacherHistory", "suspended", "events", "event-1"), {
      teacherUid: "suspended", operation: "suspend"
    });
    await setDoc(doc(db, "jwtPoints", "student"), { totalPoints: 17, totalEarned: 17 });
    await setDoc(doc(db, "jwtPoints", "student", "events", "practice-1"), {
      points: 2, eventType: "personal_practice_completed"
    });
    await setDoc(doc(db, "notifications", "student", "items", "notice-1"), {
      title: "New rehearsal task", message: "A task has been assigned.", type: "rehearsal_assigned",
      read: false, createdAt: new Date()
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme"), { status: "published" });
    await setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task"), {
      assignedTeacherUids: ["teacher", "suspended"], assignedMemberUids: ["student"], assignedRoles: []
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task", "submissions", "student"), {
      memberUid: "student", status: "completed"
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task", "submissions", "outsider"), {
      memberUid: "outsider", status: "completed"
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task", "submissions", "outsider", "assessmentHistory", "assessment-2"), {
      assessorUid: "teacher", status: "completed"
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task", "submissions", "student", "assessmentHistory", "assessment-1"), {
      assessorUid: "teacher", status: "completed"
    });
  });
});

const dbFor = uid => env.authenticatedContext(uid).firestore();

test("Music Director can read teacher registry and appointment history", async () => {
  const db = dbFor("md");
  await assertSucceeds(getDoc(doc(db, "jwtTeachers", "teacher")));
  await assertSucceeds(getDoc(doc(db, "jwtTeacherHistory", "teacher", "events", "event-1")));
});

test("teachers can read only their own registry and appointment history", async () => {
  const teacherDb = dbFor("teacher");
  await assertSucceeds(getDoc(doc(teacherDb, "jwtTeachers", "teacher")));
  await assertSucceeds(getDoc(doc(teacherDb, "jwtTeacherHistory", "teacher", "events", "event-1")));
  await assertFails(getDoc(doc(teacherDb, "jwtTeachers", "suspended")));
});

test("only actively appointed assigned teachers can read assigned tasks and assessment records", async () => {
  const activeDb = dbFor("teacher");
  const suspendedDb = dbFor("suspended");
  const taskPath = ["rehearsalProgrammes", "programme", "tasks", "task"];
  const submissionPath = [...taskPath, "submissions", "student"];
  await assertSucceeds(getDoc(doc(activeDb, ...taskPath)));
  await assertSucceeds(getDoc(doc(activeDb, ...submissionPath)));
  await assertSucceeds(getDoc(doc(activeDb, ...submissionPath, "assessmentHistory", "assessment-1")));
  await assertFails(getDoc(doc(activeDb, ...taskPath, "submissions", "outsider")));
  await assertFails(getDoc(doc(activeDb, ...taskPath, "submissions", "outsider", "assessmentHistory", "assessment-2")));
  await assertFails(getDoc(doc(suspendedDb, ...taskPath)));
  await assertFails(getDoc(doc(suspendedDb, ...submissionPath)));
  await assertFails(getDoc(doc(suspendedDb, ...submissionPath, "assessmentHistory", "assessment-1")));
});

test("teacher registry, history, submissions and assessment history are server-write only", async () => {
  const db = dbFor("md");
  await assertFails(setDoc(doc(db, "jwtTeachers", "forged"), { status: "active" }));
  await assertFails(setDoc(doc(db, "jwtTeacherHistory", "teacher", "events", "forged"), { operation: "appoint" }));
  await assertFails(setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task", "submissions", "student"), { status: "revision" }));
  await assertFails(setDoc(doc(db, "rehearsalProgrammes", "programme", "tasks", "task", "submissions", "student", "assessmentHistory", "forged"), { status: "completed" }));
});

test("legacy Admin cannot read the protected teacher registry", async () => {
  await assertFails(getDoc(doc(dbFor("admin"), "jwtTeachers", "teacher")));
});


test("active members can read the safe teacher designation but cannot forge it", async () => {
  await assertSucceeds(getDoc(doc(dbFor("student"), "jwtTeacherPublic", "teacher")));
  await assertFails(setDoc(doc(dbFor("student"), "jwtTeacherPublic", "forged"), { uid: "forged", displayName: "Fake", isTeacher: true }));
  await assertFails(setDoc(doc(dbFor("md"), "jwtTeacherPublic", "teacher"), { uid: "teacher", displayName: "Changed", isTeacher: false }));
});


test("members can read only their own private points balance and ledger", async () => {
  const studentDb = dbFor("student");
  await assertSucceeds(getDoc(doc(studentDb, "jwtPoints", "student")));
  await assertSucceeds(getDoc(doc(studentDb, "jwtPoints", "student", "events", "practice-1")));
  await assertFails(getDoc(doc(studentDb, "jwtPoints", "teacher")));
  await assertFails(setDoc(doc(studentDb, "jwtPoints", "student"), { totalPoints: 999 }));
  await assertFails(setDoc(doc(studentDb, "jwtPoints", "student", "events", "forged"), { points: 500 }));
});

test("Music Director can inspect member points but cannot alter the ledger from a client", async () => {
  const mdDb = dbFor("md");
  await assertSucceeds(getDoc(doc(mdDb, "jwtPoints", "student")));
  await assertSucceeds(getDoc(doc(mdDb, "jwtPoints", "student", "events", "practice-1")));
  await assertFails(setDoc(doc(mdDb, "jwtPoints", "student"), { totalPoints: 0 }));
});

test("notifications are private and members can only mark their own notice as read", async () => {
  const studentDb = dbFor("student");
  await assertSucceeds(getDoc(doc(studentDb, "notifications", "student", "items", "notice-1")));
  await assertFails(getDoc(doc(studentDb, "notifications", "teacher", "items", "notice-1")));
  await assertSucceeds((await import("firebase/firestore")).updateDoc(
    doc(studentDb, "notifications", "student", "items", "notice-1"),
    { read: true, readAt: (await import("firebase/firestore")).serverTimestamp() }
  ));
  await assertFails(setDoc(doc(studentDb, "notifications", "student", "items", "forged"), {
    title: "Forged", message: "No", read: false
  }));
  await assertFails((await import("firebase/firestore")).updateDoc(
    doc(studentDb, "notifications", "student", "items", "notice-1"),
    { title: "Tampered" }
  ));
});
