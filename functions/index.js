import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import { createHash, randomInt, randomUUID } from "node:crypto";

initializeApp();
const db = getFirestore();

setGlobalOptions({
  region: "africa-south1",
  maxInstances: 5
});

const PAIRING_TTL_MS = 5 * 60 * 1000;
const CODE_ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function requireAuth(request) {
  if (!request.auth?.uid) {
    throw new HttpsError("unauthenticated", "Sign in to JWT first.");
  }
  return request.auth.uid;
}

async function getActiveProfile(uid) {
  const snap = await db.collection("users").doc(uid).get();
  if (!snap.exists || snap.data()?.status !== "active") {
    throw new HttpsError("permission-denied", "An active JWT membership is required.");
  }
  return snap.data();
}

async function requireMusicDirector(uid) {
  const profile = await getActiveProfile(uid);
  if (profile.role !== "music_director") {
    throw new HttpsError("permission-denied", "Only the Music Director can pair or control the projector.");
  }
  return profile;
}

function hashCode(code) {
  return createHash("sha256").update(String(code)).digest("hex");
}

/**
 * Record an authenticated member sign-in using server-controlled timestamps.
 * The firstSignInAt field is written once and never reset on reactivation.
 * Activity events are append-only and created by the trusted Admin SDK.
 */
export const recordMemberSignIn = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    const userRef = db.collection("users").doc(uid);
    const eventRef = db.collection("memberActivity").doc(uid).collection("events").doc(randomUUID());
    let isFirstSignIn = false;

    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists || userSnap.data()?.status !== "active") {
        throw new HttpsError("permission-denied", "An active JWT membership is required.");
      }

      const userData = userSnap.data();
      isFirstSignIn = !userData.firstSignInAt;

      const profileUpdate = {
        lastSignInAt: FieldValue.serverTimestamp()
      };
      if (isFirstSignIn) {
        profileUpdate.firstSignInAt = FieldValue.serverTimestamp();
      }
      tx.update(userRef, profileUpdate);

      tx.create(eventRef, {
        eventType: isFirstSignIn ? "first_sign_in" : "sign_in",
        actorUid: uid,
        visibility: "leadership_summary",
        source: "online",
        occurredAt: FieldValue.serverTimestamp(),
        recordedAt: FieldValue.serverTimestamp()
      });
    });

    return { recorded: true, isFirstSignIn };
  }
);

/**
 * Personal rehearsal sessions are created and completed only by the owning
 * authenticated member. Server timestamps and duration are authoritative.
 */
export const startPersonalPractice = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    const profile = await getActiveProfile(uid);
    const songId = String(request.data?.songId || "").trim();
    const songTitle = String(request.data?.songTitle || "").trim().slice(0, 160);
    const role = String(request.data?.role || "").trim().slice(0, 60);
    if (!songId || !songTitle || !role) {
      throw new HttpsError("invalid-argument", "Select a song and an assigned practice role.");
    }
    if (!Array.isArray(profile.memberTypes) || !profile.memberTypes.includes(role)) {
      throw new HttpsError("permission-denied", "You can practise only a role assigned to your JWT account.");
    }

    const songSnap = await db.collection("songs").doc(songId).get();
    if (!songSnap.exists || songSnap.data()?.status !== "approved") {
      throw new HttpsError("failed-precondition", "The selected song is not currently approved.");
    }

    const sessionRef = db.collection("personalPracticeSessions").doc(uid)
      .collection("sessions").doc(randomUUID());
    await sessionRef.create({
      memberUid: uid,
      songId,
      songTitle,
      role,
      status: "in_progress",
      startedAt: FieldValue.serverTimestamp(),
      completedAt: null,
      durationSeconds: null,
      createdAt: FieldValue.serverTimestamp()
    });

    return { sessionId: sessionRef.id, started: true };
  }
);

export const finishPersonalPractice = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    await getActiveProfile(uid);
    const sessionId = String(request.data?.sessionId || "").trim();
    if (!sessionId || sessionId.length > 128) {
      throw new HttpsError("invalid-argument", "A valid practice session is required.");
    }

    const sessionRef = db.collection("personalPracticeSessions").doc(uid)
      .collection("sessions").doc(sessionId);
    let durationSeconds = 0;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(sessionRef);
      if (!snap.exists || snap.data()?.memberUid !== uid) {
        throw new HttpsError("not-found", "Practice session not found.");
      }
      const data = snap.data();
      if (data.status !== "in_progress" || !data.startedAt) {
        throw new HttpsError("failed-precondition", "This practice session is already finished.");
      }
      durationSeconds = Math.max(0, Math.floor((Date.now() - data.startedAt.toMillis()) / 1000));
      tx.update(sessionRef, {
        status: "completed",
        completedAt: FieldValue.serverTimestamp(),
        durationSeconds
      });
      tx.create(
        db.collection("memberActivity").doc(uid).collection("events").doc(randomUUID()),
        {
          eventType: "personal_practice_completed",
          actorUid: uid,
          visibility: "leadership_summary",
          source: "online",
          sessionId,
          songId: data.songId,
          songTitle: data.songTitle,
          role: data.role,
          durationSeconds,
          occurredAt: FieldValue.serverTimestamp(),
          recordedAt: FieldValue.serverTimestamp()
        }
      );
    });

    return { completed: true, durationSeconds };
  }
);

/**
 * Projector signs in with its own active JWT account and requests a short-lived
 * pairing code. Only the hash is used as the Firestore document ID.
 */
export const createProjectorPairingCode = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    const projectorProfile = await getActiveProfile(uid);
    if (projectorProfile.deviceType !== "projector") {
      throw new HttpsError("permission-denied", "This account is not registered as an authorised projector device.");
    }

    const code = String(randomInt(0, 1000000)).padStart(6, "0");
    const codeHash = hashCode(code);
    const expiresAt = Timestamp.fromMillis(Date.now() + PAIRING_TTL_MS);
    const codeRef = db.collection("projectorPairingCodes").doc(codeHash);
    const userRef = db.collection("users").doc(uid);

    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      const data = userSnap.data() || {};
      const lastIssuedAt = data.projectorPairingIssuedAt?.toMillis?.() || 0;
      if (Date.now() - lastIssuedAt < 30000) {
        throw new HttpsError("resource-exhausted", "Please wait before requesting another pairing code.");
      }
      tx.set(codeRef, {
        projectorUid: uid,
        status: "pending",
        createdAt: FieldValue.serverTimestamp(),
        expiresAt
      });
      tx.update(userRef, { projectorPairingIssuedAt: FieldValue.serverTimestamp() });
    });

    return { code, expiresAt: expiresAt.toDate().toISOString() };
  }
);

/**
 * Music Director redeems the six-digit code. The code is single-use and
 * short-lived. A successful redemption creates a session bound to both UIDs.
 */
export const pairProjector = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const mdUid = requireAuth(request);
    await requireMusicDirector(mdUid);

    const code = String(request.data?.code || "").trim();
    if (!/^\d{6}$/.test(code)) {
      throw new HttpsError("invalid-argument", "Enter the six-digit projector code.");
    }

    const codeHash = hashCode(code);
    const codeRef = db.collection("projectorPairingCodes").doc(codeHash);
    const sessionId = randomUUID();
    const sessionRef = db.collection("projectorSessions").doc(sessionId);
    const mdUserRef = db.collection("users").doc(mdUid);

    let pairingFailure = null;
    await db.runTransaction(async (tx) => {
      const [codeSnap, mdUserSnap] = await Promise.all([tx.get(codeRef), tx.get(mdUserRef)]);
      const mdData = mdUserSnap.data() || {};
      const attemptStartedAt = mdData.projectorPairAttemptStartedAt?.toMillis?.() || 0;
      const withinWindow = attemptStartedAt && Date.now() - attemptStartedAt <= CODE_ATTEMPT_WINDOW_MS;
      const attemptCount = withinWindow ? Number(mdData.projectorPairAttemptCount || 0) : 0;
      if (attemptCount >= MAX_CODE_ATTEMPTS) {
        throw new HttpsError("resource-exhausted", "Too many pairing attempts. Wait ten minutes and try again.");
      }

      tx.set(mdUserRef, {
        projectorPairAttemptStartedAt: withinWindow
          ? mdData.projectorPairAttemptStartedAt
          : FieldValue.serverTimestamp(),
        projectorPairAttemptCount: attemptCount + 1
      }, { merge: true });

      if (!codeSnap.exists) {
        pairingFailure = "not-found";
        return;
      }
      const pairing = codeSnap.data();
      if (pairing.status !== "pending" || pairing.expiresAt.toMillis() <= Date.now()) {
        pairingFailure = "expired";
        return;
      }

      tx.update(codeRef, {
        status: "paired",
        pairedBy: mdUid,
        pairedAt: FieldValue.serverTimestamp(),
        sessionId
      });
      tx.create(sessionRef, {
        status: "active",
        mdUid,
        projectorUid: pairing.projectorUid,
        createdAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + SESSION_TTL_MS),
        lastCommandSequence: 0
      });
    });

    if (pairingFailure === "not-found") {
      throw new HttpsError("not-found", "Pairing code not found or expired.");
    }
    if (pairingFailure === "expired") {
      throw new HttpsError("failed-precondition", "Pairing code has expired or was already used.");
    }

    return { sessionId, status: "paired" };
  }
);

/**
 * MD sends an allow-listed projector command. Projector clients will later
 * subscribe to their own paired session and acknowledge command IDs.
 */
export const sendProjectorCommand = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const mdUid = requireAuth(request);
    await requireMusicDirector(mdUid);

    const sessionId = String(request.data?.sessionId || "");
    const command = String(request.data?.command || "");
    const allowed = new Set([
      "PREVIOUS_SONG", "NEXT_SONG",
      "PREVIOUS_SECTION", "NEXT_SECTION",
      "TOGGLE_LYRICS_CHORDS", "BLACK_SCREEN", "RESUME_DISPLAY"
    ]);
    if (!sessionId || !allowed.has(command)) {
      throw new HttpsError("invalid-argument", "Invalid projector session or command.");
    }

    const sessionRef = db.collection("projectorSessions").doc(sessionId);
    const commandRef = sessionRef.collection("commands").doc();
    let sequence = 0;
    await db.runTransaction(async (tx) => {
      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists) {
        throw new HttpsError("not-found", "Projector session not found.");
      }
      const session = sessionSnap.data();
      if (session.status !== "active" || session.mdUid !== mdUid || !session.expiresAt || session.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError("permission-denied", "This projector session is not controlled by your account.");
      }
      sequence = Number(session.lastCommandSequence || 0) + 1;
      tx.update(sessionRef, {
        lastCommandSequence: sequence,
        lastCommandAt: FieldValue.serverTimestamp()
      });
      tx.create(commandRef, {
        command,
        sequence,
        status: "pending",
        issuedBy: mdUid,
        createdAt: FieldValue.serverTimestamp()
      });
    });

    return { accepted: true, commandId: commandRef.id, sequence };
  }
);

/**
 * Paired projector acknowledges a command after processing it. The Admin SDK
 * verifies the projector UID against the session; clients cannot forge ACKs.
 */
export const acknowledgeProjectorCommand = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const projectorUid = requireAuth(request);
    const projectorProfile = await getActiveProfile(projectorUid);
    if (projectorProfile.deviceType !== "projector") {
      throw new HttpsError("permission-denied", "An authorised active projector device is required.");
    }
    const sessionId = String(request.data?.sessionId || "");
    const commandId = String(request.data?.commandId || "");
    if (!sessionId || !commandId) {
      throw new HttpsError("invalid-argument", "Session and command IDs are required.");
    }

    const sessionRef = db.collection("projectorSessions").doc(sessionId);
    const commandRef = sessionRef.collection("commands").doc(commandId);
    await db.runTransaction(async (tx) => {
      const [sessionSnap, commandSnap] = await Promise.all([
        tx.get(sessionRef), tx.get(commandRef)
      ]);
      if (!sessionSnap.exists || sessionSnap.data()?.projectorUid !== projectorUid) {
        throw new HttpsError("permission-denied", "This projector is not paired to the session.");
      }
      const session = sessionSnap.data();
      if (session.status !== "active" || !session.expiresAt || session.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError("failed-precondition", "Projector session is no longer active.");
      }
      if (!commandSnap.exists || commandSnap.data()?.status !== "pending") {
        throw new HttpsError("not-found", "Pending command not found.");
      }
      tx.update(commandRef, {
        status: "acknowledged",
        acknowledgedAt: FieldValue.serverTimestamp(),
        acknowledgedBy: projectorUid
      });
    });
    return { acknowledged: true };
  }
);

/**
 * MD revokes a session immediately. Projector listeners must stop accepting
 * commands when status changes from active.
 */
export const revokeProjectorSession = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const mdUid = requireAuth(request);
    await requireMusicDirector(mdUid);

    const sessionId = String(request.data?.sessionId || "");
    if (!sessionId) {
      throw new HttpsError("invalid-argument", "A projector session is required.");
    }

    const sessionRef = db.collection("projectorSessions").doc(sessionId);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(sessionRef);
      if (!snap.exists || snap.data()?.mdUid !== mdUid || snap.data()?.status !== "active") {
        throw new HttpsError("not-found", "Projector session not found.");
      }
      tx.update(sessionRef, {
        status: "revoked",
        revokedAt: FieldValue.serverTimestamp(),
        revokedBy: mdUid
      });
    });
    return { revoked: true };
  }
);


/**
 * Super Admin appoints or replaces the single active Music Director.
 * Role changes and the immutable audit event are committed atomically.
 * Client-side Firestore role updates are denied by the proposed rules.
 */
export const manageMusicDirector = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const actorUid = requireAuth(request);
    const actor = await getActiveProfile(actorUid);
    if (actor.role !== "super_admin") {
      throw new HttpsError("permission-denied", "Only a Super Admin can appoint or replace the Music Director.");
    }

    const targetUid = String(request.data?.targetUid || "").trim();
    if (!targetUid || targetUid === actorUid || targetUid.length > 128) {
      throw new HttpsError("invalid-argument", "Select a different active member to appoint as Music Director.");
    }

    const targetRef = db.collection("users").doc(targetUid);
    const auditRef = db.collection("auditLogs").doc(randomUUID());
    let previousDirectorUids = [];

    await db.runTransaction(async (tx) => {
      const [targetSnap, directorsSnap] = await Promise.all([
        tx.get(targetRef),
        tx.get(db.collection("users").where("role", "==", "music_director"))
      ]);

      if (!targetSnap.exists || targetSnap.data()?.status !== "active") {
        throw new HttpsError("failed-precondition", "The selected account must be an active JWT member.");
      }
      const target = targetSnap.data();
      if (target.deviceType === "projector" || target.role === "super_admin") {
        throw new HttpsError("failed-precondition", "Projector devices and Super Admin accounts cannot be appointed as Music Director.");
      }

      const activeDirectorDocs = directorsSnap.docs.filter(
        (docSnap) => docSnap.data()?.status === "active"
      );
      previousDirectorUids = activeDirectorDocs
        .map((docSnap) => docSnap.id)
        .filter((uid) => uid !== targetUid);

      for (const directorDoc of activeDirectorDocs) {
        if (directorDoc.id !== targetUid) {
          tx.update(directorDoc.ref, {
            role: "member",
            roleUpdatedAt: FieldValue.serverTimestamp(),
            roleUpdatedBy: actorUid
          });
        }
      }

      tx.update(targetRef, {
        role: "music_director",
        roleUpdatedAt: FieldValue.serverTimestamp(),
        roleUpdatedBy: actorUid
      });

      tx.create(auditRef, {
        actorUid,
        action: previousDirectorUids.length ? "MUSIC_DIRECTOR_REPLACED" : "MUSIC_DIRECTOR_APPOINTED",
        target: "users/" + targetUid,
        details: {
          appointedUid: targetUid,
          replacedUids: previousDirectorUids,
          previousRole: target.role || "member"
        },
        createdAt: FieldValue.serverTimestamp()
      });
    });

    return {
      appointedUid: targetUid,
      replacedUids: previousDirectorUids,
      action: previousDirectorUids.length ? "replaced" : "appointed"
    };
  }
);
