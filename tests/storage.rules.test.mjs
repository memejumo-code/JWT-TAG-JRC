import { readFileSync } from "node:fs";
import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
import { ref, uploadBytes, getBytes, deleteObject } from "firebase/storage";

const PROJECT_ID = "jwt-tag-jrc-storage-rules-tests";
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync("firestore.rules.proposed", "utf8")
    },
    storage: {
      rules: readFileSync("storage.rules.proposed", "utf8")
    }
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearStorage();
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "member-1"), {
      role: "member",
      status: "active",
      memberTypes: ["vocalist"]
    });
    await setDoc(doc(db, "users", "member-2"), {
      role: "member",
      status: "active",
      memberTypes: ["instrumentalist"]
    });
    await setDoc(doc(db, "users", "inactive-member"), {
      role: "member",
      status: "inactive",
      memberTypes: []
    });
    await setDoc(doc(db, "users", "teacher-1"), {
      role: "teacher",
      status: "active",
      memberTypes: []
    });
  });
});

test("voice recordings are owner-only and active owners can upload supported audio", async () => {
  const ownerStorage = testEnv.authenticatedContext("member-1").storage();
  const ownerFile = ref(ownerStorage, "personalVoiceRecordings/member-1/take-1.webm");
  const payload = new Uint8Array([1, 2, 3, 4]);
  await assertSucceeds(uploadBytes(ownerFile, payload, { contentType: "audio/webm" }));
  await assertSucceeds(getBytes(ownerFile));

  const otherMemberStorage = testEnv.authenticatedContext("member-2").storage();
  await assertFails(getBytes(ref(otherMemberStorage, "personalVoiceRecordings/member-1/take-1.webm")));

  const teacherStorage = testEnv.authenticatedContext("teacher-1").storage();
  await assertFails(getBytes(ref(teacherStorage, "personalVoiceRecordings/member-1/take-1.webm")));

  await assertSucceeds(deleteObject(ownerFile));
});

test("inactive owners cannot upload and unsupported content types are rejected", async () => {
  const inactiveStorage = testEnv.authenticatedContext("inactive-member").storage();
  await assertFails(uploadBytes(
    ref(inactiveStorage, "personalVoiceRecordings/inactive-member/take.webm"),
    new Uint8Array([1, 2, 3]),
    { contentType: "audio/webm" }
  ));

  const ownerStorage = testEnv.authenticatedContext("member-1").storage();
  await assertFails(uploadBytes(
    ref(ownerStorage, "personalVoiceRecordings/member-1/not-audio.txt"),
    new Uint8Array([1, 2, 3]),
    { contentType: "text/plain" }
  ));
});

test("voice recording files cannot be overwritten or accessed by unauthenticated users", async () => {
  const ownerStorage = testEnv.authenticatedContext("member-1").storage();
  const file = ref(ownerStorage, "personalVoiceRecordings/member-1/take-2.ogg");
  await assertSucceeds(uploadBytes(file, new Uint8Array([1, 2]), { contentType: "audio/ogg" }));
  await assertFails(uploadBytes(file, new Uint8Array([3, 4]), { contentType: "audio/ogg" }));

  const otherMemberStorage = testEnv.authenticatedContext("member-2").storage();
  await assertFails(deleteObject(ref(otherMemberStorage, "personalVoiceRecordings/member-1/take-2.ogg")));

  const unauthenticatedStorage = testEnv.unauthenticatedContext().storage();
  await assertFails(getBytes(ref(unauthenticatedStorage, "personalVoiceRecordings/member-1/take-2.ogg")));
});
