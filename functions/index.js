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
      const [codeSnap, mdUserSnap, mdSessionsSnap] = await Promise.all([
        tx.get(codeRef),
        tx.get(mdUserRef),
        tx.get(db.collection("projectorSessions")
          .where("mdUid", "==", mdUid).where("status", "==", "active"))
      ]);
      const mdData = mdUserSnap.data() || {};
      const attemptStartedAt = mdData.projectorPairAttemptStartedAt?.toMillis?.() || 0;
      const withinWindow = attemptStartedAt && Date.now() - attemptStartedAt <= CODE_ATTEMPT_WINDOW_MS;
      const attemptCount = withinWindow ? Number(mdData.projectorPairAttemptCount || 0) : 0;
      if (attemptCount >= MAX_CODE_ATTEMPTS) {
        throw new HttpsError("resource-exhausted", "Too many pairing attempts. Wait ten minutes and try again.");
      }

      if (!codeSnap.exists) {
        pairingFailure = "not-found";
      } else {
        const pairing = codeSnap.data();
        if (pairing.status !== "pending" || !pairing.expiresAt || pairing.expiresAt.toMillis() <= Date.now()) {
          pairingFailure = "expired";
        } else {
          // Read all session documents before any transaction writes.
          const projectorSessionsSnap = await tx.get(db.collection("projectorSessions")
            .where("projectorUid", "==", pairing.projectorUid)
            .where("status", "==", "active"));
          const sessionsToRevoke = new Map();
          for (const sessionDoc of [...mdSessionsSnap.docs, ...projectorSessionsSnap.docs]) {
            sessionsToRevoke.set(sessionDoc.id, sessionDoc);
          }
          for (const sessionDoc of sessionsToRevoke.values()) {
            tx.update(sessionDoc.ref, {
              status: "revoked",
              revokedAt: FieldValue.serverTimestamp(),
              revokedBy: mdUid,
              revokeReason: "replaced_by_new_pairing"
            });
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
        }
      }

      tx.set(mdUserRef, {
        projectorPairAttemptStartedAt: withinWindow
          ? mdData.projectorPairAttemptStartedAt
          : FieldValue.serverTimestamp(),
        projectorPairAttemptCount: attemptCount + 1
      }, { merge: true });
    });;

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
    const requestId = String(request.data?.requestId || "");
    const allowed = new Set([
      "PREVIOUS_SONG", "NEXT_SONG",
      "PREVIOUS_SECTION", "NEXT_SECTION",
      "TOGGLE_LYRICS_CHORDS", "BLACK_SCREEN", "RESUME_DISPLAY"
    ]);
    if (!sessionId || !allowed.has(command) || !/^[a-zA-Z0-9_-]{16,80}$/.test(requestId)) {
      throw new HttpsError("invalid-argument", "Invalid projector session, command or request ID.");
    }

    const sessionRef = db.collection("projectorSessions").doc(sessionId);
    const commandRef = sessionRef.collection("commands").doc(requestId);
    let sequence = 0;
    await db.runTransaction(async (tx) => {
      const [sessionSnap, existingCommandSnap] = await Promise.all([
        tx.get(sessionRef), tx.get(commandRef)
      ]);
      if (!sessionSnap.exists) {
        throw new HttpsError("not-found", "Projector session not found.");
      }
      const session = sessionSnap.data();
      if (session.status !== "active" || session.mdUid !== mdUid || !session.expiresAt || session.expiresAt.toMillis() <= Date.now()) {
        throw new HttpsError("permission-denied", "This projector session is not controlled by your account.");
      }
      if (existingCommandSnap.exists) {
        const existingCommand = existingCommandSnap.data();
        if (existingCommand.issuedBy !== mdUid || existingCommand.command !== command) {
          throw new HttpsError("already-exists", "This request ID has already been used for another command.");
        }
        sequence = Number(existingCommand.sequence || 0);
        return;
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
    const directorControlRef = db.collection("settings").doc("musicDirectorControl");
    const auditRef = db.collection("auditLogs").doc(randomUUID());
    let previousDirectorUids = [];

    await db.runTransaction(async (tx) => {
      // A shared control document serialises appointments even when no
      // current Music Director exists (an empty role query alone cannot).
      const [targetSnap, directorsSnap, controlSnap] = await Promise.all([
        tx.get(targetRef),
        tx.get(db.collection("users").where("role", "==", "music_director")),
        tx.get(directorControlRef)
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

      // Read every outgoing director's active projector sessions before
      // writing any role or session changes in this transaction.
      const outgoingSessionSnapshots = await Promise.all(previousDirectorUids.map(uid =>
        tx.get(db.collection("projectorSessions")
          .where("mdUid", "==", uid)
          .where("status", "==", "active"))
      ));

      for (const directorDoc of activeDirectorDocs) {
        if (directorDoc.id !== targetUid) {
          tx.update(directorDoc.ref, {
            role: "member",
            roleUpdatedAt: FieldValue.serverTimestamp(),
            roleUpdatedBy: actorUid
          });
        }
      }

      outgoingSessionSnapshots.flatMap(snapshot => snapshot.docs).forEach(sessionDoc => {
        tx.update(sessionDoc.ref, {
          status: "revoked",
          revokedAt: FieldValue.serverTimestamp(),
          revokedBy: actorUid,
          revokeReason: "music_director_replaced"
        });
      });

      tx.update(targetRef, {
        role: "music_director",
        roleUpdatedAt: FieldValue.serverTimestamp(),
        roleUpdatedBy: actorUid
      });

      // Updating this singleton causes concurrent appointment transactions
      // to conflict and retry against the latest director assignment.
      tx.set(directorControlRef, {
        currentDirectorUid: targetUid,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actorUid,
        revision: Number(controlSnap.data()?.revision || 0) + 1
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
 * Publish a shared service programme only after validating every song against
 * the authoritative approved-song collection. Admin SDK writes bypass client
 * rules, so the entire publication and audit event are committed atomically.
 */
export const publishServicePlaylist = onCall(
  { enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== "true" },
  async (request) => {
    const uid = requireAuth(request);
    await requireMusicDirector(uid);
    const playlistId = String(request.data?.playlistId || "").trim();
    if (!playlistId || playlistId.length > 128 || playlistId.includes("/")) {
      throw new HttpsError("invalid-argument", "A valid service programme ID is required.");
    }

    const playlistRef = db.collection("servicePlaylists").doc(playlistId);
    const playlistSnap = await playlistRef.get();
    if (!playlistSnap.exists) {
      throw new HttpsError("not-found", "Service programme not found.");
    }
    const playlist = playlistSnap.data();
    if (playlist.status !== "draft") {
      throw new HttpsError("failed-precondition", "Only a draft programme can be published.");
    }
    const songIds = playlist.songIds;
    if (!Array.isArray(songIds) || songIds.length < 1 || songIds.length > 100
      || songIds.some(id => typeof id !== "string" || !id.trim() || id.includes("/"))
      || new Set(songIds).size !== songIds.length) {
      throw new HttpsError("invalid-argument", "The programme must contain 1–100 unique, valid song IDs.");
    }

    const songRefs = songIds.map(id => db.collection("songs").doc(id));
    const songSnaps = await db.getAll(...songRefs);
    const invalidSong = songSnaps.find((snap, index) =>
      !snap.exists || snap.data()?.status !== "approved" || snap.id !== songIds[index]
    );
    if (invalidSong) {
      throw new HttpsError("failed-precondition", "Every programme song must exist and be approved. Review the song selection before publishing.");
    }

    const auditRef = db.collection("auditLogs").doc(randomUUID());
    const batch = db.batch();
    batch.update(playlistRef, {
      status: "published",
      updatedBy: uid,
      updatedAt: FieldValue.serverTimestamp(),
      auditId: auditRef.id
    });
    batch.create(auditRef, {
      actorUid: uid,
      action: "SERVICE_PLAYLIST_UPDATED",
      target: "servicePlaylists/" + playlistId,
      details: { status: "published", songCount: songIds.length },
      createdAt: FieldValue.serverTimestamp()
    });
    await batch.commit();
    return { playlistId, status: "published", songCount: songIds.length };
  }
);


// Secure cross-device rehearsal control. All writes and sequence allocation
// run in trusted Functions; Firestore clients have read-only access.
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

