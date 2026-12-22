import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signOut
} from "firebase/auth";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";

const PROJECT_ID = "jwt-tag-jrc-functions-tests";
const AUTH_URL = "http://127.0.0.1:9099";
let testEnv;
const apps = [];

async function makeActor(label, profile) {
  const app = initializeApp({
    apiKey: "demo-api-key",
    authDomain: "localhost",
    projectId: PROJECT_ID,
    appId: "1:123456789:web:jwtfunctionstest"
  }, "test-" + label + "-" + Date.now() + "-" + Math.random());
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, AUTH_URL, { disableWarnings: true });
  const credential = await createUserWithEmailAndPassword(
    auth,
    label + "-" + Date.now() + "@example.test",
    "TestPassword123!"
  );
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users", credential.user.uid), profile);
  });
  const functions = getFunctions(app, "africa-south1");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  return { app, auth, uid: credential.user.uid, functions };
}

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

test("projector pairing, command acknowledgement and revocation enforce account ownership", async () => {
  const md = await makeActor("md", { role: "music_director", status: "active" });
  const projector = await makeActor("projector", {
    role: "member", status: "active", deviceType: "projector"
  });
  const member = await makeActor("member", { role: "member", status: "active" });

  const call = (actor, name) => httpsCallable(actor.functions, name);

  await assert.rejects(
    call(md, "createProjectorPairingCode")({}),
    error => error.code === "functions/permission-denied"
  );
  await assert.rejects(
    call(member, "pairProjector")({ code: "123456" }),
    error => error.code === "functions/permission-denied"
  );

  const issued = await call(projector, "createProjectorPairingCode")({});
  assert.match(issued.data.code, /^\d{6}$/);
  assert.ok(Date.parse(issued.data.expiresAt) > Date.now());

  const paired = await call(md, "pairProjector")({ code: issued.data.code });
  assert.equal(paired.data.status, "paired");
  assert.ok(paired.data.sessionId);

  await assert.rejects(
    call(md, "pairProjector")({ code: issued.data.code }),
    error => error.code === "functions/failed-precondition"
  );

  const sent1 = await call(md, "sendProjectorCommand")({
    sessionId: paired.data.sessionId, command: "NEXT_SONG", requestId: "jwt-test-next-song-0001"
  });
  const sent2 = await call(md, "sendProjectorCommand")({
    sessionId: paired.data.sessionId, command: "BLACK_SCREEN", requestId: "jwt-test-black-screen-0002"
  });
  assert.ok(sent1.data.commandId);
  assert.ok(sent2.data.commandId);

  assert.equal(sent1.data.sequence, 1);
  assert.equal(sent2.data.sequence, 2);
  const retrySent1 = await call(md, "sendProjectorCommand")({
    sessionId: paired.data.sessionId, command: "NEXT_SONG", requestId: "jwt-test-next-song-0001"
  });
  assert.equal(retrySent1.data.commandId, sent1.data.commandId);
  assert.equal(retrySent1.data.sequence, sent1.data.sequence);

  await assert.rejects(
    call(md, "acknowledgeProjectorCommand")({
      sessionId: paired.data.sessionId, commandId: sent1.data.commandId
    }),
    error => error.code === "functions/permission-denied"
  );
  const ack = await call(projector, "acknowledgeProjectorCommand")({
    sessionId: paired.data.sessionId, commandId: sent1.data.commandId
  });
  assert.equal(ack.data.acknowledged, true);

  // Pairing a replacement projector must revoke the previous active session.
  const replacementProjector = await makeActor("projector-replacement", {
    role: "member", status: "active", deviceType: "projector"
  });
  const replacementCode = await call(replacementProjector, "createProjectorPairingCode")({});
  const replacementPair = await call(md, "pairProjector")({ code: replacementCode.data.code });
  assert.ok(replacementPair.data.sessionId);
  await assert.rejects(
    call(md, "sendProjectorCommand")({
      sessionId: paired.data.sessionId, command: "NEXT_SONG", requestId: "jwt-test-old-session-0003"
    }),
    error => error.code === "functions/permission-denied"
  );
  const replacementCommand = await call(md, "sendProjectorCommand")({
    sessionId: replacementPair.data.sessionId, command: "NEXT_SONG", requestId: "jwt-test-replacement-0004"
  });
  assert.equal(replacementCommand.data.sequence, 1);

  await call(md, "revokeProjectorSession")({ sessionId: replacementPair.data.sessionId });
  await assert.rejects(
    call(md, "sendProjectorCommand")({
      sessionId: replacementPair.data.sessionId, command: "NEXT_SONG", requestId: "jwt-test-revoked-0005"
    }),
    error => error.code === "functions/permission-denied"
  );
});


test("Super Admin Music Director appointment replaces the previous director and records audit", async () => {
  const admin = await makeActor("super-admin", { role: "super_admin", status: "active" });
  const outgoingDirector = await makeActor("outgoing-director", { role: "music_director", status: "active" });
  const outgoingProjector = await makeActor("outgoing-projector", {
    role: "member", status: "active", deviceType: "projector"
  });
  const first = await makeActor("first-director", { role: "member", status: "active" });
  const second = await makeActor("second-director", { role: "member", status: "active" });
  const call = actor => httpsCallable(actor.functions, "manageMusicDirector");
  const outgoingSessionId = "outgoing-md-session";

  // Use one privileged test context for seeding and all post-call assertions.
  // Repeatedly creating rules-disabled Firestore contexts in this test can
  // collide with emulator SDK initialization between callback invocations.
  await testEnv.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, "projectorSessions", outgoingSessionId), {
      mdUid: outgoingDirector.uid, projectorUid: outgoingProjector.uid, status: "active"
    });

    const firstResult = await call(admin)({ targetUid: first.uid });
    const outgoingSession = await firestore.doc("projectorSessions/" + outgoingSessionId).get();
    assert.equal(outgoingSession.data().status, "revoked");
    assert.equal(outgoingSession.data().revokeReason, "music_director_replaced");
    assert.equal(firstResult.data.appointedUid, first.uid);
    assert.ok(firstResult.data.replacedUids.includes(outgoingDirector.uid));

    const secondResult = await call(admin)({ targetUid: second.uid });
    assert.equal(secondResult.data.appointedUid, second.uid);
    assert.deepEqual(secondResult.data.replacedUids, [first.uid]);

    const firstProfile = await firestore.doc("users/" + first.uid).get();
    const secondProfile = await firestore.doc("users/" + second.uid).get();
    assert.equal(firstProfile.data().role, "member");
    assert.equal(secondProfile.data().role, "music_director");

    const audit = await getDocs(collection(firestore, "auditLogs"));
    assert.ok(audit.docs.some(docSnap =>
      docSnap.data().action === "MUSIC_DIRECTOR_REPLACED"
      && docSnap.data().details?.appointedUid === first.uid
    ));
    assert.ok(audit.docs.some(docSnap =>
      docSnap.data().action === "MUSIC_DIRECTOR_REPLACED"
      && docSnap.data().details?.appointedUid === second.uid
    ));
  });
});


test("service programme publication validates approved song references and writes an audit event", async () => {
  const md = await makeActor("playlist-md", { role: "music_director", status: "active" });
  const member = await makeActor("playlist-member", { role: "member", status: "active" });
  const call = actor => httpsCallable(actor.functions, "publishServicePlaylist");
  const playlistId = "service-programme-valid";
  await testEnv.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, "songs", "approved-one"), { status: "approved", title: "Song One" });
    await setDoc(doc(firestore, "songs", "pending-one"), { status: "pending", title: "Song Two" });
    const base = {
      title: "Sunday Service", date: "2026-12-27", theme: "Thanksgiving",
      songIds: ["approved-one"], status: "draft", createdBy: md.uid,
      updatedBy: md.uid, createdAt: new Date(), updatedAt: new Date(), auditId: "seed"
    };
    await setDoc(doc(firestore, "servicePlaylists", playlistId), base);
    await setDoc(doc(firestore, "servicePlaylists", "missing-song"), {
      ...base, songIds: ["not-in-library"]
    });
    await setDoc(doc(firestore, "servicePlaylists", "unapproved-song"), {
      ...base, songIds: ["pending-one"]
    });
    await setDoc(doc(firestore, "servicePlaylists", "duplicate-song"), {
      ...base, songIds: ["approved-one", "approved-one"]
    });
  });

  await assert.rejects(
    call(member)({ playlistId }),
    error => error.code === "functions/permission-denied"
  );
  await assert.rejects(
    call(md)({ playlistId: "missing-song" }),
    error => error.code === "functions/failed-precondition"
  );
  await assert.rejects(
    call(md)({ playlistId: "unapproved-song" }),
    error => error.code === "functions/failed-precondition"
  );
  await assert.rejects(
    call(md)({ playlistId: "duplicate-song" }),
    error => error.code === "functions/invalid-argument"
  );

  const published = await call(md)({ playlistId });
  assert.equal(published.data.status, "published");
  assert.equal(published.data.songCount, 1);
  await testEnv.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    const saved = await getDoc(doc(firestore, "servicePlaylists", playlistId));
    assert.equal(saved.data().status, "published");
    assert.equal(saved.data().updatedBy, md.uid);
    const audit = await getDocs(collection(firestore, "auditLogs"));
    assert.ok(audit.docs.some(item =>
      item.data().action === "SERVICE_PLAYLIST_UPDATED"
      && item.data().target === "servicePlaylists/" + playlistId
      && item.data().details?.songCount === 1
    ));
  });
});

test("rehearsal sessions enforce MD ownership and server-sequenced cue publishing", async () => {
  const md = await makeActor("rehearsal-md", { role: "music_director", status: "active" });
  const otherMd = await makeActor("rehearsal-other-md", { role: "music_director", status: "active" });
  const member = await makeActor("rehearsal-member", { role: "member", status: "active" });
  const call = (actor, name) => httpsCallable(actor.functions, name);
  await assert.rejects(call(member, "startRehearsalSession")({ songTitle: "Test" }),
    error => error.code === "functions/permission-denied");
  const started = await call(md, "startRehearsalSession")({
    songTitle: "Test Song", currentSection: "Verse", currentChord: "C", instruction: "Begin softly", tempo: 82
  });
  assert.ok(started.data.sessionId);
  await assert.rejects(call(otherMd, "publishRehearsalCue")({
    sessionId: started.data.sessionId, currentSection: "Chorus", currentChord: "G", instruction: "", tempo: 90
  }), error => error.code === "functions/permission-denied");
  const first = await call(md, "publishRehearsalCue")({
    sessionId: started.data.sessionId, currentSection: "Chorus", currentChord: "G", instruction: "Build", tempo: 90
  });
  const second = await call(md, "publishRehearsalCue")({
    sessionId: started.data.sessionId, currentSection: "Bridge", currentChord: "Am", instruction: "Drop drums", tempo: 76
  });
  assert.equal(first.data.sequence, 1);
  assert.equal(second.data.sequence, 2);
  await call(md, "endRehearsalSession")({ sessionId: started.data.sessionId });
  await assert.rejects(call(md, "publishRehearsalCue")({
    sessionId: started.data.sessionId, currentSection: "Outro", currentChord: "C", instruction: "", tempo: 80
  }), error => error.code === "functions/permission-denied");
});
