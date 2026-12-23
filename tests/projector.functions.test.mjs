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
import { doc, setDoc } from "firebase/firestore";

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
    sessionId: paired.data.sessionId, command: "NEXT_SONG"
  });
  const sent2 = await call(md, "sendProjectorCommand")({
    sessionId: paired.data.sessionId, command: "BLACK_SCREEN"
  });
  assert.ok(sent1.data.commandId);
  assert.ok(sent2.data.commandId);

  assert.equal(sent1.data.sequence, 1);
  assert.equal(sent2.data.sequence, 2);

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

  await call(md, "revokeProjectorSession")({ sessionId: paired.data.sessionId });
  await assert.rejects(
    call(md, "sendProjectorCommand")({
      sessionId: paired.data.sessionId, command: "NEXT_SONG"
    }),
    error => error.code === "functions/permission-denied"
  );
});

test("server projector programmes are published only by the paired Music Director and fetched only by that projector", async () => {
  const md = await makeActor("publisher", { role: "music_director", status: "active" });
  const projector = await makeActor("programme-projector", {
    role: "member", status: "active", deviceType: "projector"
  });
  const otherProjector = await makeActor("other-projector", {
    role: "member", status: "active", deviceType: "projector"
  });
  const member = await makeActor("programme-member", { role: "member", status: "active" });
  const call = (actor, name) => httpsCallable(actor.functions, name);

  const issued = await call(projector, "createProjectorPairingCode")({});
  const paired = await call(md, "pairProjector")({ code: issued.data.code });
  const slides = [{ title: "Opening Song", lines: "Praise the Lord\\nAll the earth", align: "center", style: "emerald" }];

  await assert.rejects(
    call(member, "publishProjectorProgramme")({ title: "Unauthorised", slides }),
    error => error.code === "functions/permission-denied"
  );
  const published = await call(md, "publishProjectorProgramme")({ title: "Sunday Service", slides });
  assert.equal(published.data.published, true);
  assert.ok(published.data.programmeId);
  assert.ok(published.data.expiresAt > Date.now());

  const fetched = await call(projector, "getProjectorProgramme")({ sessionId: paired.data.sessionId });
  assert.equal(fetched.data.found, true);
  assert.equal(fetched.data.title, "Sunday Service");
  assert.equal(fetched.data.slides.length, 1);
  assert.equal(fetched.data.slides[0].title, "Opening Song");

  await assert.rejects(
    call(otherProjector, "getProjectorProgramme")({ sessionId: paired.data.sessionId }),
    error => error.code === "functions/permission-denied"
  );

  const replacement = await call(md, "publishProjectorProgramme")({
    title: "Updated Sunday Service",
    slides: [{ title: "Closing Song", lines: "Go in peace", align: "center", style: "midnight" }]
  });
  assert.notEqual(replacement.data.programmeId, published.data.programmeId);
  const latest = await call(projector, "getProjectorProgramme")({ sessionId: paired.data.sessionId });
  assert.equal(latest.data.programmeId, replacement.data.programmeId);
  assert.equal(latest.data.title, "Updated Sunday Service");

  await call(md, "revokeProjectorSession")({ sessionId: paired.data.sessionId });
  await assert.rejects(
    call(projector, "getProjectorProgramme")({ sessionId: paired.data.sessionId }),
    error => error.code === "functions/permission-denied"
  );
});
