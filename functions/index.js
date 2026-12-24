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
    throw new HttpsError("permission-denied", "Only the Music Director can perform this action.");
  }
  return profile;
}

/**
 * Award points inside the caller's Firestore transaction.
 * The event document is the idempotency key; client writes are never used.
 */
function awardJwtPointsInTransaction(tx, uid, eventId, points, eventType, details = {}) {
  const memberRef = db.collection("jwtPoints").doc(uid);
  const eventRef = memberRef.collection("events").doc(eventId);
  tx.create(eventRef, {
    points,
    eventType,
    details,
    awardedAt: FieldValue.serverTimestamp()
  });
  tx.set(memberRef, {
    totalPoints: FieldValue.increment(points),
    totalEarned: FieldValue.increment(points),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
}

function notificationRef(uid, notificationId = randomUUID()) {
  return db.collection("notifications").doc(uid).collection("items").doc(notificationId);
}
function buildNotification(title, message, type, related = {}) {
  return {
    title: String(title).slice(0, 100),
    message: String(message).slice(0, 240),
    type,
    related,
    read: false,
    createdAt: FieldValue.serverTimestamp()
  };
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
    const assignedPracticePart = String(profile.practicePart || "").trim();
    const assignedMinistryRoles = Array.isArray(profile.memberTypes) ? profile.memberTypes : [];
    if (assignedPracticePart !== role && !assignedMinistryRoles.includes(role)) {
      throw new HttpsError("permission-denied", "You can practise only a role or practice part assigned to your JWT account.");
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
    let completedSession = null;
    let alreadyCompleted = false;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(sessionRef);
      if (!snap.exists || snap.data()?.memberUid !== uid) {
        throw new HttpsError("not-found", "Practice session not found.");
      }
      const data = snap.data();
      if (data.status === "completed") {
        durationSeconds = Number(data.durationSeconds) || 0;
        completedSession = { songId: data.songId, songTitle: data.songTitle, role: data.role };
        alreadyCompleted = true;
        return;
      }
      if (data.status !== "in_progress" || !data.startedAt) {
        throw new HttpsError("failed-precondition", "This practice session cannot be completed.");
      }
      durationSeconds = Math.max(0, Math.floor((Date.now() - data.startedAt.toMillis()) / 1000));
      completedSession = { songId: data.songId, songTitle: data.songTitle, role: data.role };
      tx.update(sessionRef, {
        status: "completed",
        completedAt: FieldValue.serverTimestamp(),
        durationSeconds
      });
      awardJwtPointsInTransaction(tx, uid, "practice_" + sessionId, 2, "personal_practice_completed", { durationSeconds });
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
    if (alreadyCompleted) {
      return { completed: true, durationSeconds, pointsAwarded: 0, notified: 0 };
    }

    // Notification routing is best-effort. A malformed assignment or failed
    // notification write must never undo a committed practice completion.
    let notificationsSent = 0;
    try {
      const memberProfile = await getActiveProfile(uid);
      const recipients = new Set();
      const activeUsersSnap = await db.collection("users").where("status", "==", "active").get();
      activeUsersSnap.docs.filter(item => item.data()?.role === "music_director")
        .forEach(item => recipients.add(item.id));
  
      const programmesSnap = await db.collection("rehearsalProgrammes")
        .where("status", "==", "published").get();
      const assignedTeacherUids = new Set();
      for (const programmeDoc of programmesSnap.docs) {
        const tasksSnap = await programmeDoc.ref.collection("tasks").get();
        for (const taskDoc of tasksSnap.docs) {
          const task = taskDoc.data();
          const directlyAssigned = Array.isArray(task.assignedMemberUids)
            && task.assignedMemberUids.includes(uid);
          const memberRoles = [
            ...(Array.isArray(memberProfile.memberTypes) ? memberProfile.memberTypes : []),
            String(memberProfile.practicePart || "").trim()
          ].filter(Boolean);
          const roleAssigned = Array.isArray(task.assignedRoles)
            && task.assignedRoles.some(role => memberRoles.includes(role));
          if (!directlyAssigned && !roleAssigned) continue;
          (Array.isArray(task.assignedTeacherUids) ? task.assignedTeacherUids : [])
            .forEach(teacherUid => assignedTeacherUids.add(teacherUid));
        }
      }
      for (const teacherUid of assignedTeacherUids) {
        const teacherSnap = await db.collection("jwtTeachers").doc(teacherUid).get();
        const teacherUserSnap = await db.collection("users").doc(teacherUid).get();
        if (teacherSnap.exists && teacherSnap.data()?.status === "active"
          && teacherUserSnap.exists && teacherUserSnap.data()?.status === "active") {
          recipients.add(teacherUid);
        }
      }
      recipients.delete(uid);
      const memberName = String(memberProfile.displayName || memberProfile.name || "A JWT member").slice(0, 80);
      const songTitle = String(completedSession?.songTitle || "Personal practice").slice(0, 120);
      const practiceRole = String(completedSession?.role || "Unspecified").slice(0, 60);
      const notificationWrites = [...recipients].map(recipientUid =>
        notificationRef(recipientUid, "practice_" + sessionId).set(buildNotification(
          "Personal practice completed",
          memberName + " completed " + songTitle + " · " + practiceRole
            + " · " + Math.round(durationSeconds / 60) + " min · 2 JWT points earned.",
          "personal_practice_completed",
          { memberUid: uid, songId: completedSession?.songId || null, role: practiceRole, durationSeconds, points: 2 }
        ))
      );
      await Promise.all(notificationWrites);
      notificationsSent = notificationWrites.length;
      return { completed: true, durationSeconds, pointsAwarded: 2, notified: notificationsSent };
    } catch (error) {
      console.warn("Practice notifications could not be delivered:", error);
    }
    return { completed: true, durationSeconds, pointsAwarded: 2, notified: notificationsSent };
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
 * Publish an approved projector programme through a trusted server write.
 * Only the Music Director who owns the active paired session may publish.
 */
export const publishProjectorProgramme = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const mdUid = requireAuth(request);
    await requireMusicDirector(mdUid);
    let sessionId = String(request.data?.sessionId || "").trim();
    const title = String(request.data?.title || "").trim().slice(0, 160);
    const rawSlides = request.data?.slides;
    if (!title || !Array.isArray(rawSlides) || rawSlides.length < 1 || rawSlides.length > 100) {
      throw new HttpsError("invalid-argument", "Provide a title and 1–100 slides.");
    }
    if (!sessionId) {
      const activeSessions = await db.collection("projectorSessions")
        .where("mdUid", "==", mdUid).where("status", "==", "active").limit(10).get();
      const current = activeSessions.docs
        .filter(item => item.data()?.expiresAt?.toMillis?.() > Date.now())
        .sort((a, b) => (b.data()?.createdAt?.toMillis?.() || 0) - (a.data()?.createdAt?.toMillis?.() || 0))[0];
      if (!current) throw new HttpsError("failed-precondition", "Pair an authorised projector before publishing.");
      sessionId = current.id;
    }
    const slides = rawSlides.map((slide, index) => {
      const heading = String(slide?.title || "").trim().slice(0, 160);
      const lines = String(slide?.lines || "").slice(0, 5000);
      const align = ["center", "left", "right"].includes(slide?.align) ? slide.align : "center";
      const style = ["emerald", "midnight", "warm"].includes(slide?.style) ? slide.style : "emerald";
      if (!heading && !lines.trim()) {
        throw new HttpsError("invalid-argument", "Slide " + (index + 1) + " is empty.");
      }
      return { title: heading, lines, align, style, order: index };
    });
    const sessionRef = db.collection("projectorSessions").doc(sessionId);
    const programmeRef = db.collection("projectorProgrammes").doc(randomUUID());
    const publishedAt = Date.now();
    const expiresAt = publishedAt + 12 * 60 * 60 * 1000;
    let projectorUid = "";
    await db.runTransaction(async (tx) => {
      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists) {
        throw new HttpsError("not-found", "Projector session not found.");
      }
      const session = sessionSnap.data();
      if (session.status !== "active" || session.mdUid !== mdUid || !session.expiresAt || session.expiresAt.toMillis() <= publishedAt) {
        throw new HttpsError("permission-denied", "An active projector session controlled by your account is required.");
      }
      projectorUid = session.projectorUid;
      tx.create(programmeRef, {
        title, slides, status: "published", mdUid, projectorUid, sessionId,
        publishedAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(expiresAt),
        createdAt: FieldValue.serverTimestamp()
      });
      tx.update(sessionRef, {
        currentProgrammeId: programmeRef.id,
        programmeUpdatedAt: FieldValue.serverTimestamp()
      });
    });
    return { published: true, programmeId: programmeRef.id, projectorUid, expiresAt };
  }
);

/**
 * Projector retrieves only the current programme published for its own active
 * paired session. Programme data is never accepted from local browser storage.
 */
export const getProjectorProgramme = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const projectorUid = requireAuth(request);
    const profile = await getActiveProfile(projectorUid);
    if (profile.deviceType !== "projector") {
      throw new HttpsError("permission-denied", "An authorised projector device is required.");
    }
    const sessionId = String(request.data?.sessionId || "").trim();
    if (!sessionId) {
      throw new HttpsError("invalid-argument", "An active projector session is required.");
    }
    const sessionSnap = await db.collection("projectorSessions").doc(sessionId).get();
    if (!sessionSnap.exists || sessionSnap.data()?.projectorUid !== projectorUid ||
        sessionSnap.data()?.status !== "active" ||
        !sessionSnap.data()?.expiresAt ||
        sessionSnap.data().expiresAt.toMillis() <= Date.now()) {
      throw new HttpsError("permission-denied", "This projector session is not active for your device.");
    }
    const programmeId = String(sessionSnap.data()?.currentProgrammeId || "");
    if (!programmeId) return { found: false };
    const programmeSnap = await db.collection("projectorProgrammes").doc(programmeId).get();
    if (!programmeSnap.exists) return { found: false };
    const data = programmeSnap.data();
    if (data.sessionId !== sessionId || data.projectorUid !== projectorUid ||
        data.status !== "published" || !data.expiresAt ||
        data.expiresAt.toMillis() <= Date.now()) return { found: false };
    return {
      found: true,
      programmeId: programmeSnap.id,
      title: data.title,
      slides: data.slides,
      expiresAt: data.expiresAt.toMillis()
    };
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




/**
 * The Music Director exclusively manages JWT teacher appointments.
 * The current registry is separate from append-only appointment history.
 * Every state change and its audit event are committed atomically.
 */
export const manageJwtTeacher = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const actorUid = requireAuth(request);
    await requireMusicDirector(actorUid);

    const targetUid = String(request.data?.targetUid || "").trim();
    const operation = String(request.data?.operation || "").trim();
    const reason = String(request.data?.reason || "").trim().slice(0, 500);
    const allowedOperations = new Set(["appoint", "suspend", "remove", "reinstate"]);
    if (!targetUid || targetUid.length > 128 || targetUid === actorUid || !allowedOperations.has(operation)) {
      throw new HttpsError("invalid-argument", "Select a valid member and teacher-management action.");
    }
    if (["suspend", "remove"].includes(operation) && reason.length < 3) {
      throw new HttpsError("invalid-argument", "Provide a reason of at least three characters.");
    }

    const targetRef = db.collection("users").doc(targetUid);
    const teacherRef = db.collection("jwtTeachers").doc(targetUid);
    const publicTeacherRef = db.collection("jwtTeacherPublic").doc(targetUid);
    const historyRef = db.collection("jwtTeacherHistory").doc(targetUid)
      .collection("events").doc(randomUUID());
    const auditRef = db.collection("auditLogs").doc(randomUUID());
    let resultingStatus = "";

    await db.runTransaction(async (tx) => {
      const [targetSnap, teacherSnap] = await Promise.all([
        tx.get(targetRef),
        tx.get(teacherRef)
      ]);
      if (!targetSnap.exists || targetSnap.data()?.status !== "active") {
        throw new HttpsError("failed-precondition", "The selected account must be an active JWT member.");
      }
      const target = targetSnap.data();
      if (target.deviceType === "projector" || ["super_admin", "admin", "music_director"].includes(target.role)) {
        throw new HttpsError("failed-precondition", "Only an active ordinary JWT member can hold a teacher appointment.");
      }

      const current = teacherSnap.exists ? teacherSnap.data() : null;
      if (operation === "appoint") {
        if (current && current.status !== "removed") {
          throw new HttpsError("already-exists", "This member already has a teacher record. Suspend, remove or reinstate the existing appointment instead.");
        }
        resultingStatus = "active";
      } else {
        if (!current) {
          throw new HttpsError("not-found", "No teacher appointment exists for this member.");
        }
        if (operation === "suspend") {
          if (current.status !== "active") {
            throw new HttpsError("failed-precondition", "Only an active teacher can be suspended.");
          }
          resultingStatus = "suspended";
        } else if (operation === "remove") {
          if (!["active", "suspended"].includes(current.status)) {
            throw new HttpsError("failed-precondition", "This teacher is already removed.");
          }
          resultingStatus = "removed";
        } else {
          if (!["suspended", "removed"].includes(current.status)) {
            throw new HttpsError("failed-precondition", "Only a suspended or removed teacher can be reinstated.");
          }
          resultingStatus = "active";
        }
      }

      const now = FieldValue.serverTimestamp();
      const teacherUpdate = {
        uid: targetUid,
        displayName: String(target.displayName || "").slice(0, 80),
        status: resultingStatus,
        updatedAt: now,
        updatedBy: actorUid
      };
      if (operation === "appoint") {
        teacherUpdate.appointedAt = now;
        teacherUpdate.appointedBy = actorUid;
        teacherUpdate.suspendedAt = null;
        teacherUpdate.removedAt = null;
      } else if (operation === "suspend") {
        teacherUpdate.suspendedAt = now;
        teacherUpdate.suspendedBy = actorUid;
        teacherUpdate.suspensionReason = reason;
      } else if (operation === "remove") {
        teacherUpdate.removedAt = now;
        teacherUpdate.removedBy = actorUid;
        teacherUpdate.removalReason = reason;
      } else if (operation === "reinstate") {
        teacherUpdate.reinstatedAt = now;
        teacherUpdate.reinstatedBy = actorUid;
        teacherUpdate.suspendedAt = null;
        teacherUpdate.suspendedBy = null;
        teacherUpdate.suspensionReason = null;
        teacherUpdate.removedAt = null;
        teacherUpdate.removedBy = null;
        teacherUpdate.removalReason = null;
      }

      if (teacherSnap.exists) {
        tx.update(teacherRef, teacherUpdate);
      } else {
        tx.create(teacherRef, {
          ...teacherUpdate,
          createdAt: now,
          createdBy: actorUid
        });
      }
      tx.set(publicTeacherRef, {
        uid: targetUid,
        displayName: String(target.displayName || "").slice(0, 80),
        isTeacher: resultingStatus === "active",
        updatedAt: now
      });
      tx.create(historyRef, {
        teacherUid: targetUid,
        actorUid,
        operation,
        previousStatus: current?.status || null,
        resultingStatus,
        reason: reason || null,
        occurredAt: now
      });
      tx.create(auditRef, {
        actorUid,
        action: "JWT_TEACHER_" + operation.toUpperCase(),
        target: "jwtTeachers/" + targetUid,
        details: {
          teacherUid: targetUid,
          previousStatus: current?.status || null,
          resultingStatus,
          reason: reason || null
        },
        createdAt: now
      });
    });

    return { teacherUid: targetUid, operation, status: resultingStatus };
  }
);

/**
 * General rehearsal programmes are published by the Music Director.
 * Tasks can be assigned to named members, ministry roles, or both.
 * Individual progress and assessment records are stored per member.
 */
export const createGeneralRehearsalProgramme = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    await requireMusicDirector(uid);
    const title = String(request.data?.title || "").trim().slice(0, 120);
    const description = String(request.data?.description || "").trim().slice(0, 1200);
    const tasks = Array.isArray(request.data?.tasks) ? request.data.tasks : [];
    if (!title || !tasks.length || tasks.length > 30) {
      throw new HttpsError("invalid-argument", "Enter a programme title and between 1 and 30 tasks.");
    }

    const [activeUsersSnap, activeTeachersSnap] = await Promise.all([
      db.collection("users").where("status", "==", "active").get(),
      db.collection("jwtTeachers").where("status", "==", "active").get()
    ]);
    const activeProfiles = new Map(activeUsersSnap.docs
      .filter(docSnap => docSnap.data()?.deviceType !== "projector")
      .map(docSnap => [docSnap.id, docSnap.data()]));
    const activeTeacherUids = new Set(activeTeachersSnap.docs.map(docSnap => docSnap.id));
    const validRoles = new Set(
      [...activeProfiles.values()].flatMap(data => Array.isArray(data.memberTypes) ? data.memberTypes : [])
    );
    const prepared = [];
    for (const item of tasks) {
      const taskTitle = String(item?.title || "").trim().slice(0, 120);
      const taskDescription = String(item?.description || "").trim().slice(0, 1200);
      const assignedMemberUids = [...new Set(
        (Array.isArray(item?.assignedMemberUids) ? item.assignedMemberUids : [])
          .map(value => String(value).trim()).filter(Boolean)
      )].slice(0, 50);
      const assignedRoles = [...new Set(
        (Array.isArray(item?.assignedRoles) ? item.assignedRoles : [])
          .map(value => String(value).trim()).filter(Boolean)
      )].slice(0, 12);
      const assignedTeacherUids = [...new Set(
        (Array.isArray(item?.assignedTeacherUids) ? item.assignedTeacherUids : [])
          .map(value => String(value).trim()).filter(Boolean)
      )].slice(0, 20);
      const songId = String(item?.songId || "").trim();
      const dueAtMs = item?.dueAt ? Date.parse(item.dueAt) : null;
      if (!taskTitle || (!assignedMemberUids.length && !assignedRoles.length)) {
        throw new HttpsError("invalid-argument", "Every task needs a title and at least one member or role assignment.");
      }
      if (assignedRoles.some(role => role.length > 60 || !validRoles.has(role))) {
        throw new HttpsError("invalid-argument", "A task contains an unknown ministry role. Refresh the active member assignments and try again.");
      }
      if (assignedMemberUids.some(id => !activeProfiles.has(id))) {
        throw new HttpsError("failed-precondition", "Every assigned member must be an active JWT member.");
      }
      if (assignedTeacherUids.some(id => !activeProfiles.has(id) || !activeTeacherUids.has(id))) {
        throw new HttpsError("failed-precondition", "Every assigned assessor must be an active JWT member with an active teacher appointment.");
      }
      if (item?.dueAt && (!Number.isFinite(dueAtMs) || dueAtMs <= 0)) {
        throw new HttpsError("invalid-argument", "A task contains an invalid deadline.");
      }
      let songTitle = "";
      if (songId) {
        const songSnap = await db.collection("songs").doc(songId).get();
        if (!songSnap.exists || songSnap.data()?.status !== "approved") {
          throw new HttpsError("failed-precondition", "A selected song is not currently approved.");
        }
        songTitle = String(songSnap.data()?.title || "Approved song").slice(0, 160);
      }
      prepared.push({
        title: taskTitle,
        description: taskDescription,
        songId: songId || null,
        songTitle,
        assignedMemberUids,
        assignedRoles,
        assignedTeacherUids,
        dueAt: dueAtMs ? Timestamp.fromMillis(dueAtMs) : null
      });
    }

    const programmeRef = db.collection("rehearsalProgrammes").doc();
    const batch = db.batch();
    batch.create(programmeRef, {
      title,
      description,
      status: "published",
      createdBy: uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      taskCount: prepared.length
    });
    prepared.forEach(task => {
      const taskRef = programmeRef.collection("tasks").doc();
      batch.create(taskRef, {
        ...task,
        programmeId: programmeRef.id,
        createdAt: FieldValue.serverTimestamp()
      });
    });
    batch.create(db.collection("auditLogs").doc(randomUUID()), {
      actorUid: uid,
      action: "GENERAL_REHEARSAL_PROGRAMME_PUBLISHED",
      target: "rehearsalProgrammes/" + programmeRef.id,
      details: { title, taskCount: prepared.length },
      createdAt: FieldValue.serverTimestamp()
    });
    await batch.commit();

    // Notify each distinct assigned member and teacher after the programme is
    // safely published. Role assignments are resolved against active profiles.
    const recipients = new Map();
    for (const task of prepared) {
      const assigned = new Set(task.assignedMemberUids);
      for (const [memberUid, member] of activeProfiles.entries()) {
        if (Array.isArray(member.memberTypes) && task.assignedRoles.some(role => member.memberTypes.includes(role))) {
          assigned.add(memberUid);
        }
      }
      for (const memberUid of assigned) {
        if (!recipients.has(memberUid)) recipients.set(memberUid, []);
        recipients.get(memberUid).push(task.title);
      }
      for (const teacherUid of task.assignedTeacherUids) {
        if (!recipients.has(teacherUid)) recipients.set(teacherUid, []);
        recipients.get(teacherUid).push("Assessment: " + task.title);
      }
    }
    const notificationEntries = [...recipients.entries()];
    for (let offset = 0; offset < notificationEntries.length; offset += 400) {
      const noticeBatch = db.batch();
      for (const [memberUid, taskTitles] of notificationEntries.slice(offset, offset + 400)) {
        noticeBatch.create(notificationRef(memberUid), buildNotification(
          "New rehearsal programme: " + title,
          taskTitles.length === 1
            ? "A new task has been assigned: " + taskTitles[0]
            : taskTitles.length + " tasks have been assigned to you.",
          "rehearsal_assigned",
          { programmeId: programmeRef.id }
        ));
      }
      await noticeBatch.commit();
    }
    return { programmeId: programmeRef.id, taskCount: prepared.length, notifiedMembers: recipients.size, published: true };
  }
);

export const setGeneralRehearsalTaskProgress = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    const profile = await getActiveProfile(uid);
    const programmeId = String(request.data?.programmeId || "").trim();
    const taskId = String(request.data?.taskId || "").trim();
    const status = String(request.data?.status || "").trim();
    const note = String(request.data?.note || "").trim().slice(0, 1200);
    if (!programmeId || !taskId || !["practising", "submitted"].includes(status)) {
      throw new HttpsError("invalid-argument", "A valid task and progress status are required.");
    }
    const programmeRef = db.collection("rehearsalProgrammes").doc(programmeId);
    const taskRef = programmeRef.collection("tasks").doc(taskId);
    const submissionRef = taskRef.collection("submissions").doc(uid);
    await db.runTransaction(async tx => {
      const [programmeSnap, taskSnap, submissionSnap] = await Promise.all([
        tx.get(programmeRef), tx.get(taskRef), tx.get(submissionRef)
      ]);
      if (!programmeSnap.exists || programmeSnap.data()?.status !== "published" || !taskSnap.exists) {
        throw new HttpsError("not-found", "This published rehearsal task could not be found.");
      }
      const task = taskSnap.data();
      const byMember = Array.isArray(task.assignedMemberUids) && task.assignedMemberUids.includes(uid);
      const memberRoles = [
        ...(Array.isArray(profile.memberTypes) ? profile.memberTypes : []),
        String(profile.practicePart || "").trim()
      ].filter(Boolean);
      const byRole = Array.isArray(task.assignedRoles)
        && task.assignedRoles.some(role => memberRoles.includes(role));
      if (!byMember && !byRole) {
        throw new HttpsError("permission-denied", "This task is not assigned to your account or ministry role.");
      }
      if (submissionSnap.exists && submissionSnap.data()?.status === "completed") {
        throw new HttpsError("failed-precondition", "This task has already been assessed as completed.");
      }
      if (submissionSnap.exists && submissionSnap.data()?.status === "submitted" && status === "practising") {
        throw new HttpsError("failed-precondition", "Your submission is awaiting assessment. Wait for feedback before restarting practice.");
      }
      const data = {
        memberUid: uid,
        memberDisplayName: String(profile.displayName || request.auth.token?.name || "JWT member").slice(0, 80),
        status,
        note,
        updatedAt: FieldValue.serverTimestamp()
      };
      if (!submissionSnap.exists) data.createdAt = FieldValue.serverTimestamp();
      if (status === "submitted") data.submittedAt = FieldValue.serverTimestamp();
      const submissionData = submissionSnap.data() || {};
      if (status === "submitted" && !submissionData.pointsSubmittedAwardedAt) {
        data.pointsSubmittedAwardedAt = FieldValue.serverTimestamp();
        awardJwtPointsInTransaction(tx, uid, "task_submitted_" + programmeId + "_" + taskId, 5, "rehearsal_task_submitted", { programmeId, taskId });
      }
      tx.set(submissionRef, data, { merge: true });
      if (status === "submitted") {
        for (const teacherUid of (Array.isArray(task.assignedTeacherUids) ? task.assignedTeacherUids : [])) {
          tx.create(notificationRef(teacherUid), buildNotification(
            "Rehearsal work submitted",
            String(profile.displayName || "A JWT member") + " submitted: " + String(task.title || "Assigned task"),
            "rehearsal_submission",
            { programmeId, taskId }
          ));
        }
      }
      tx.create(db.collection("memberActivity").doc(uid).collection("events").doc(randomUUID()), {
        eventType: status === "submitted"
          ? "general_rehearsal_task_submitted"
          : "general_rehearsal_task_practising",
        actorUid: uid,
        visibility: "leadership_summary",
        source: "online",
        programmeId,
        taskId,
        taskTitle: task.title,
        occurredAt: FieldValue.serverTimestamp(),
        recordedAt: FieldValue.serverTimestamp()
      });
    });
    return { saved: true, status };
  }
);


/**
 * Return minimal practice and rehearsal activity summaries to authorised
 * leadership. Teachers are restricted to members assigned to their tasks.
 * Private practice sessions, recordings, and recording metadata are never read.
 */
export const getPracticeActivitySummary = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    const profile = await getActiveProfile(uid);
    const isLeadership = ["music_director", "admin", "super_admin"].includes(String(profile.role || ""));
    const teacherSnap = isLeadership ? null : await db.collection("jwtTeachers").doc(uid).get();
    const isTeacher = Boolean(teacherSnap?.exists && teacherSnap.data()?.status === "active");
    if (!isLeadership && !isTeacher) {
      throw new HttpsError("permission-denied", "Only authorised leadership or an appointed teacher can view practice summaries.");
    }

    const activeUsersSnap = await db.collection("users").where("status", "==", "active").get();
    const activeProfiles = new Map(activeUsersSnap.docs
      .filter(item => item.data()?.deviceType !== "projector")
      .map(item => [item.id, item.data()]));
    let visibleMemberUids;
    if (isLeadership) {
      visibleMemberUids = [...activeProfiles.keys()];
    } else {
      const programmesSnap = await db.collection("rehearsalProgrammes").where("status", "==", "published").get();
      const assigned = new Set();
      for (const programmeDoc of programmesSnap.docs) {
        const tasksSnap = await programmeDoc.ref.collection("tasks").get();
        for (const taskDoc of tasksSnap.docs) {
          const task = taskDoc.data();
          if (!Array.isArray(task.assignedTeacherUids) || !task.assignedTeacherUids.includes(uid)) continue;
          for (const memberUid of (Array.isArray(task.assignedMemberUids) ? task.assignedMemberUids : [])) {
            if (activeProfiles.has(memberUid)) assigned.add(memberUid);
          }
          const roles = Array.isArray(task.assignedRoles) ? task.assignedRoles : [];
          if (roles.length) {
            for (const [memberUid, member] of activeProfiles.entries()) {
              const memberRoles = [
                ...(Array.isArray(member.memberTypes) ? member.memberTypes : []),
                String(member.practicePart || "").trim()
              ].filter(Boolean);
              if (roles.some(role => memberRoles.includes(role))) assigned.add(memberUid);
            }
          }
        }
      }
      visibleMemberUids = [...assigned];
    }

    const summaries = await Promise.all(visibleMemberUids.map(async memberUid => {
      const member = activeProfiles.get(memberUid) || {};
      const eventsSnap = await db.collection("memberActivity").doc(memberUid)
        .collection("events").orderBy("occurredAt", "desc").limit(250).get();
      const events = eventsSnap.docs.map(item => item.data())
        .filter(item => item.visibility === "leadership_summary");
      const practice = events.filter(item => item.eventType === "personal_practice_completed");
      const assessments = events.filter(item => [
        "general_rehearsal_task_completed", "general_rehearsal_task_revision_requested"
      ].includes(item.eventType));
      const roleTotals = new Map();
      for (const event of practice) {
        const role = String(event.role || "Unspecified");
        const total = roleTotals.get(role) || { role, count: 0, duration: 0 };
        total.count += 1;
        total.duration += Number(event.durationSeconds) || 0;
        roleTotals.set(role, total);
      }
      const latest = practice[0] || null;
      const rated = assessments.filter(item => Number.isInteger(item.performanceRating)
        && item.performanceRating >= 1 && item.performanceRating <= 5);
      return {
        uid: memberUid,
        name: String(member.displayName || member.name || "JWT Member").slice(0, 100),
        email: String(member.email || "").slice(0, 160),
        roles: Array.isArray(member.memberTypes) ? member.memberTypes : [],
        lastSignInAt: member.lastSignInAt?.toDate?.()?.toISOString?.() || null,
        sessionCount: practice.length,
        duration: practice.reduce((sum, item) => sum + (Number(item.durationSeconds) || 0), 0),
        practiceByRole: [...roleTotals.values()].sort((a, b) => b.count - a.count),
        lastPracticeAt: latest?.occurredAt?.toDate?.()?.toISOString?.() || null,
        lastPracticeMs: latest?.occurredAt?.toMillis?.() || 0,
        taskCompleted: assessments.filter(item => item.eventType === "general_rehearsal_task_completed").length,
        revisionRequested: assessments.filter(item => item.eventType === "general_rehearsal_task_revision_requested").length,
        assessmentCount: assessments.length,
        averageRating: rated.length ? rated.reduce((sum, item) => sum + item.performanceRating, 0) / rated.length : 0,
        teacherAssessments: assessments.filter(item => item.assessorRole === "teacher").length,
        mdAssessments: assessments.filter(item => item.assessorRole === "music_director").length
      };
    }));
    return { members: summaries, scope: isLeadership ? "leadership" : "assigned_teacher" };
  }
);

export const assessGeneralRehearsalTask = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    const assessorProfile = await getActiveProfile(uid);
    const programmeId = String(request.data?.programmeId || "").trim();
    const taskId = String(request.data?.taskId || "").trim();
    const memberUid = String(request.data?.memberUid || "").trim();
    const status = String(request.data?.status || "").trim();
    const feedback = String(request.data?.feedback || "").trim().slice(0, 1200);
    const rating = Number(request.data?.rating);
    if (!programmeId || !taskId || !memberUid || !["completed", "revision"].includes(status)) {
      throw new HttpsError("invalid-argument", "Select a submitted task and a valid assessment outcome.");
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new HttpsError("invalid-argument", "Select a performance rating from 1 to 5.");
    }
    if (status === "revision" && !feedback) {
      throw new HttpsError("invalid-argument", "Feedback is required when requesting a revision.");
    }
    const programmeRef = db.collection("rehearsalProgrammes").doc(programmeId);
    const taskRef = programmeRef.collection("tasks").doc(taskId);
    const submissionRef = taskRef.collection("submissions").doc(memberUid);
    const memberRef = db.collection("users").doc(memberUid);
    const teacherRef = db.collection("jwtTeachers").doc(uid);
    const assessmentEventRef = submissionRef.collection("assessmentHistory").doc(randomUUID());
    await db.runTransaction(async tx => {
      const isMusicDirector = assessorProfile.role === "music_director";
      const reads = [tx.get(programmeRef), tx.get(taskRef), tx.get(submissionRef), tx.get(memberRef)];
      if (!isMusicDirector) reads.push(tx.get(teacherRef));
      const [programmeSnap, taskSnap, submissionSnap, memberSnap, teacherSnap] = await Promise.all(reads);
      if (!programmeSnap.exists || programmeSnap.data()?.status !== "published" || !taskSnap.exists || !submissionSnap.exists
        || !memberSnap.exists || memberSnap.data()?.status !== "active") {
        throw new HttpsError("not-found", "The published task or member submission could not be found.");
      }
      const task = taskSnap.data();
      const isAssignedTeacher = Array.isArray(task.assignedTeacherUids)
        && task.assignedTeacherUids.includes(uid);
      const hasActiveAppointment = isMusicDirector || (
        Boolean(teacherSnap?.exists) && teacherSnap.data()?.status === "active"
      );
      if (!isMusicDirector && (!isAssignedTeacher || !hasActiveAppointment)) {
        throw new HttpsError("permission-denied", "Only the Music Director or an actively appointed teacher assigned to this task can assess it.");
      }
      const memberProfile = memberSnap.data();
      const memberRoles = [
        ...(Array.isArray(memberProfile.memberTypes) ? memberProfile.memberTypes : []),
        String(memberProfile.practicePart || "").trim()
      ].filter(Boolean);
      const memberAssigned = Array.isArray(task.assignedMemberUids) && task.assignedMemberUids.includes(memberUid);
      const memberRoleAssigned = Array.isArray(task.assignedRoles)
        && task.assignedRoles.some(role => memberRoles.includes(role));
      if (!isMusicDirector && !memberAssigned && !memberRoleAssigned) {
        throw new HttpsError("permission-denied", "This member is not assigned to the task being assessed.");
      }
      if (!["submitted", "revision"].includes(submissionSnap.data()?.status)) {
        throw new HttpsError("failed-precondition", "Only submitted work or work awaiting revision can be assessed.");
      }
      const assessedAt = FieldValue.serverTimestamp();
      tx.update(submissionRef, {
        status,
        rating,
        feedback,
        assessedBy: uid,
        assessedAt,
        updatedAt: assessedAt
      });
      tx.create(assessmentEventRef, {
        programmeId,
        taskId,
        memberUid,
        assessorUid: uid,
        assessorRole: isMusicDirector ? "music_director" : "teacher",
        status,
        rating,
        feedback,
        occurredAt: assessedAt
      });
      if (status === "completed") {
        awardJwtPointsInTransaction(tx, memberUid, "task_completed_" + programmeId + "_" + taskId, 10, "rehearsal_task_completed", { programmeId, taskId, rating });
      }
      tx.create(notificationRef(memberUid), buildNotification(
        status === "completed" ? "Rehearsal task completed" : "Rehearsal task needs revision",
        status === "completed"
          ? "Your task was assessed as completed. Rating: " + rating + "/5."
          : "Your assessor requested a revision. Open the rehearsal programme to review feedback.",
        status === "completed" ? "assessment_completed" : "assessment_revision",
        { programmeId, taskId }
      ));
      tx.create(db.collection("memberActivity").doc(memberUid).collection("events").doc(randomUUID()), {
        eventType: status === "completed" ? "general_rehearsal_task_completed" : "general_rehearsal_task_revision_requested",
        actorUid: uid,
        memberUid,
        visibility: "leadership_summary",
        source: "online",
        programmeId,
        taskId,
        taskTitle: task.title || "",
        assessmentStatus: status,
        performanceRating: rating,
        assessorRole: isMusicDirector ? "music_director" : "teacher",
        occurredAt: assessedAt,
        recordedAt: assessedAt
      });
    });
    return { assessed: true, status };
  }
);

// Live rehearsal desk: start, cue and end. Restored from the rehearsal branch.
function validateRehearsalText(value, max, field) {
  const text = String(value ?? "").trim();
  if (text.length > max) throw new HttpsError("invalid-argument", field + " is too long.");
  return text;
}

export const startRehearsalSession = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    await requireMusicDirector(uid);
    const songTitle = validateRehearsalText(request.data?.songTitle || "JWT rehearsal", 160, "Song title");
    const currentSection = validateRehearsalText(request.data?.currentSection, 100, "Section");
    const currentChord = validateRehearsalText(request.data?.currentChord, 40, "Chord");
    const instruction = validateRehearsalText(request.data?.instruction, 500, "Instruction");
    const tempo = Number(request.data?.tempo || 80);
    if (!Number.isInteger(tempo) || tempo < 30 || tempo > 240) {
      throw new HttpsError("invalid-argument", "Tempo must be an integer between 30 and 240 BPM.");
    }
    const sessionRef = db.collection("rehearsalSessions").doc(randomUUID());
    await sessionRef.create({
      churchId: "tag-jrc", songTitle, status: "active", tempo,
      currentSection, currentChord, instruction, createdBy: uid,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 4 * 60 * 60 * 1000),
      lastSequence: 0
    });
    return { sessionId: sessionRef.id, status: "active" };
  }
);

export const publishRehearsalCue = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    await requireMusicDirector(uid);
    const sessionId = String(request.data?.sessionId || "");
    if (!sessionId || sessionId.includes("/") || sessionId.length > 128) {
      throw new HttpsError("invalid-argument", "A valid rehearsal session is required.");
    }
    const currentSection = validateRehearsalText(request.data?.currentSection, 100, "Section");
    const currentChord = validateRehearsalText(request.data?.currentChord, 40, "Chord");
    const instruction = validateRehearsalText(request.data?.instruction, 500, "Instruction");
    const tempo = Number(request.data?.tempo || 80);
    if (!Number.isInteger(tempo) || tempo < 30 || tempo > 240) {
      throw new HttpsError("invalid-argument", "Tempo must be an integer between 30 and 240 BPM.");
    }
    const sessionRef = db.collection("rehearsalSessions").doc(sessionId);
    const cueRef = sessionRef.collection("cues").doc(randomUUID());
    let sequence = 0;
    await db.runTransaction(async tx => {
      const snap = await tx.get(sessionRef);
      if (!snap.exists) throw new HttpsError("not-found", "Rehearsal session not found.");
      const session = snap.data();
      if (session.createdBy !== uid || session.status !== "active"
        || !session.expiresAt || session.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError("permission-denied", "This rehearsal is not active or owned by your account.");
      }
      sequence = Number(session.lastSequence || 0) + 1;
      tx.update(sessionRef, {
        currentSection, currentChord, instruction, tempo,
        lastSequence: sequence, updatedAt: FieldValue.serverTimestamp()
      });
      tx.create(cueRef, {
        type: "cue", sequence, currentSection, currentChord, instruction, tempo,
        createdBy: uid, createdAt: FieldValue.serverTimestamp()
      });
    });
    return { published: true, sequence };
  }
);

export const endRehearsalSession = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    await requireMusicDirector(uid);
    const sessionId = String(request.data?.sessionId || "");
    if (!sessionId || sessionId.includes("/") || sessionId.length > 128) {
      throw new HttpsError("invalid-argument", "A valid rehearsal session is required.");
    }
    const ref = db.collection("rehearsalSessions").doc(sessionId);
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.data().createdBy !== uid || snap.data().status !== "active") {
        throw new HttpsError("permission-denied", "This active rehearsal is not owned by your account.");
      }
      tx.update(ref, { status: "ended", endedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    });
    return { ended: true };
  }
);
