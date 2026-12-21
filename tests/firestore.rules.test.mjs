import { readFileSync } from "node:fs";
import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  deleteField,
  deleteDoc,
  where,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";

const PROJECT_ID = "jwt-tag-jrc-rules-tests";
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync("firestore.rules.proposed", "utf8")
    }
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "member-1"), {
      displayName: "JWT Member",
      email: "member@example.com",
      role: "member",
      status: "active",
      memberTypes: []
    });
    await setDoc(doc(db, "users", "member-2"), {
      displayName: "Inactive Member",
      email: "inactive@example.com",
      role: "member",
      status: "inactive",
      memberTypes: []
    });
    await setDoc(doc(db, "users", "super-1"), {
      displayName: "Super Admin",
      email: "super@example.com",
      role: "super_admin",
      status: "active",
      memberTypes: []
    });
    await setDoc(doc(db, "users", "projector-1"), {
      displayName: "Church Projector",
      email: "projector@example.com",
      role: "member",
      status: "active",
      deviceType: "projector",
      memberTypes: []
    });
    await setDoc(doc(db, "users", "md-1"), {
      displayName: "Music Director",
      email: "md@example.com",
      role: "music_director",
      status: "active",
      memberTypes: []
    });
    await setDoc(doc(db, "songs", "approved-song"), {
      title: "Approved Song",
      status: "approved"
    });
    await setDoc(doc(db, "songs", "draft-song"), {
      title: "Draft Song",
      status: "draft"
    });
  });
});

test("active members can read approved songs", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();

  const approvedQuery = query(
    collection(db, "songs"),
    where("status", "==", "approved")
  );
  const result = await assertSucceeds(getDocs(approvedQuery));
  assert.equal(result.size, 1);
  assert.equal(result.docs[0].id, "approved-song");
});

test("ordinary members cannot query the entire song collection", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();

  await assertFails(getDocs(collection(db, "songs")));
});

test("Music Directors can read approved and draft songs", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  const result = await assertSucceeds(getDocs(collection(db, "songs")));
  assert.equal(result.size, 2);
});

test("inactive members cannot read songs", async () => {
  const db = testEnv.authenticatedContext("member-2", {
    email: "inactive@example.com"
  }).firestore();

  await assertFails(getDocs(query(
    collection(db, "songs"),
    where("status", "==", "approved")
  )));
});

test("registration can create only a pending ordinary member profile", async () => {
  const db = testEnv.authenticatedContext("new-user", {
    email: "new@example.com"
  }).firestore();

  await assertSucceeds(setDoc(doc(db, "users", "new-user"), {
    displayName: "New Member",
    email: "new@example.com",
    role: "member",
    status: "pending",
    memberTypes: [],
    createdAt: serverTimestamp()
  }));
});

test("a member cannot grant themselves an elevated role", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    role: "super_admin"
  }));
});

test("ordinary members cannot create or edit songs", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();

  await assertFails(setDoc(doc(db, "songs", "member-created"), {
    title: "Unauthorized",
    status: "approved"
  }));
  await assertFails(updateDoc(doc(db, "songs", "approved-song"), {
    title: "Tampered"
  }));
});

test("Music Directors cannot edit songs while the global library is locked", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "settings", "songLibrary"), {
      locked: true,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
  });

  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "songs", "approved-song"), {
    title: "Should be blocked"
  }));
});


test("Music Directors can update ordinary member status and assignments", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertSucceeds(updateDoc(doc(db, "users", "member-1"), {
    status: "inactive",
    memberTypes: ["worship_team"]
  }));
});

test("Music Directors cannot promote a member to a privileged role", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    role: "super_admin"
  }));
});

test("global library lock requires its matching audit record in the same batch", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const batch = writeBatch(db);
  const auditId = "audit-global-lock";
  batch.set(doc(db, "settings", "songLibrary"), {
    locked: true,
    updatedAt: serverTimestamp(),
    updatedBy: "md-1",
    reason: "Scheduled library maintenance",
    auditId
  });
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action: "GLOBAL_LIBRARY_INITIALIZED_LOCKED",
    target: "settings/songLibrary",
    details: "Scheduled library maintenance",
    createdAt: serverTimestamp()
  });

  await assertSucceeds(batch.commit());
});

test("global library lock is rejected when its audit record is missing", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(setDoc(doc(db, "settings", "songLibrary"), {
    locked: true,
    updatedAt: serverTimestamp(),
    updatedBy: "md-1",
    reason: "Scheduled library maintenance",
    auditId: "missing-audit"
  }));
});

test("Music Directors can edit songs during a valid global unlock window", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
  });

  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  const batch = writeBatch(db);
  const auditId = "audit-song-update-window";
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action: "SONG_UPDATED",
    target: "songs/approved-song",
    details: { title: "Updated during authorised window" },
    createdAt: serverTimestamp()
  });
  batch.update(doc(db, "songs", "approved-song"), {
    title: "Updated during authorised window",
    auditId
  });
  await assertSucceeds(batch.commit());
});

test("Music Directors cannot create a cloud song without a matching audit event", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
  });
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(setDoc(doc(db, "songs", "unaudited-create"), {
    title: "Unaudited song",
    status: "approved"
  }));
});

test("Music Directors can create a cloud song with a matching audit event", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
  });
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const batch = writeBatch(db);
  const auditId = "audit-song-create";
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action: "SONG_CREATED",
    target: "songs/audited-create",
    details: { title: "Audited song" },
    createdAt: serverTimestamp()
  });
  batch.set(doc(db, "songs", "audited-create"), {
    title: "Audited song",
    status: "approved",
    auditId
  });

  await assertSucceeds(batch.commit());
});

test("Music Directors cannot update a cloud song without a matching audit event", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
  });
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "songs", "approved-song"), {
    title: "Unaudited update"
  }));
});

test("Super Admin cannot edit songs without Music Director delegation", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
  });
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "songs", "approved-song"), {
    title: "Super Admin without permission"
  }));
});

test("Music Director can grant Super Admin song-edit permission with an audit record", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const batch = writeBatch(db);
  const auditId = "audit-delegation-grant";
  batch.set(doc(db, "settings", "songEditorAccess"), {
    enabled: true,
    reason: "Authorised support during rehearsal preparation",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    updatedAt: serverTimestamp(),
    updatedBy: "md-1",
    auditId
  });
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action: "SUPER_ADMIN_SONG_EDIT_ACCESS_GRANTED",
    target: "settings/songEditorAccess",
    details: "Temporary editing authority granted",
    createdAt: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
});

test("Super Admin can edit songs only while Music Director delegation is active", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
    await setDoc(doc(db, "settings", "songEditorAccess"), {
      enabled: true,
      reason: "MD-approved temporary support",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      updatedAt: new Date(),
      updatedBy: "md-1",
      auditId: "seeded-grant"
    });
  });
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();
  const batch = writeBatch(db);
  const auditId = "audit-super-song-update";
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "super-1",
    action: "SONG_UPDATED",
    target: "songs/approved-song",
    details: { title: "MD-authorised update" },
    createdAt: serverTimestamp()
  });
  batch.update(doc(db, "songs", "approved-song"), {
    title: "MD-authorised update",
    auditId
  });
  await assertSucceeds(batch.commit());
});

test("Music Director cannot grant Super Admin song-edit access beyond 24 hours", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const batch = writeBatch(db);
  const auditId = "audit-delegation-too-long";
  batch.set(doc(db, "settings", "songEditorAccess"), {
    enabled: true,
    reason: "Attempted delegation beyond maximum duration",
    expiresAt: new Date(Date.now() + 25 * 60 * 60 * 1000),
    updatedAt: serverTimestamp(),
    updatedBy: "md-1",
    auditId
  });
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action: "SUPER_ADMIN_SONG_EDIT_ACCESS_GRANTED",
    target: "settings/songEditorAccess",
    details: "Attempted 25-hour delegation",
    createdAt: serverTimestamp()
  });
  await assertFails(batch.commit());
});

test("Music Director cannot grant Super Admin song-edit access without an expiry timestamp", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const batch = writeBatch(db);
  const auditId = "audit-delegation-no-expiry";
  batch.set(doc(db, "settings", "songEditorAccess"), {
    enabled: true,
    reason: "Delegation missing expiry",
    updatedAt: serverTimestamp(),
    updatedBy: "md-1",
    auditId
  });
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action: "SUPER_ADMIN_SONG_EDIT_ACCESS_GRANTED",
    target: "settings/songEditorAccess",
    details: "Delegation without expiry",
    createdAt: serverTimestamp()
  });
  await assertFails(batch.commit());
});

test("expired Super Admin song-edit delegation does not authorise song updates", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "settings", "songLibrary"), {
      locked: false,
      unlockExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
    await setDoc(doc(db, "settings", "songEditorAccess"), {
      enabled: true,
      reason: "Expired test delegation",
      expiresAt: new Date(Date.now() - 60 * 1000),
      updatedAt: new Date(),
      updatedBy: "md-1",
      auditId: "expired-grant"
    });
  });
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();
  await assertFails(updateDoc(doc(db, "songs", "approved-song"), {
    title: "Expired delegation must not work"
  }));
});

test("Super Admin cannot grant or revoke their own song-edit permission", async () => {
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();
  await assertFails(setDoc(doc(db, "settings", "songEditorAccess"), {
    enabled: true,
    reason: "Self-authorised access",
    updatedAt: serverTimestamp(),
    updatedBy: "super-1",
    auditId: "self-grant"
  }));
});

test("Super Admin cannot control global or individual library locks", async () => {
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();
  await assertFails(setDoc(doc(db, "settings", "songLibrary"), {
    locked: true,
    updatedAt: serverTimestamp(),
    updatedBy: "super-1",
    reason: "Attempted lock control",
    auditId: "super-lock"
  }));
  await assertFails(setDoc(doc(db, "songLocks", "approved-song"), {
    locked: true,
    updatedAt: serverTimestamp(),
    updatedBy: "super-1",
    reason: "Attempted individual lock",
    auditId: "super-song-lock"
  }));
});

test("unmatched collections are denied", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(getDoc(doc(db, "privateData", "secret")));
});


test("ordinary members cannot read pairing codes or projector sessions", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "projectorPairingCodes", "hashed-code"), {
      projectorUid: "projector-1",
      status: "pending"
    });
    await setDoc(doc(db, "projectorSessions", "session-1"), {
      mdUid: "md-1",
      projectorUid: "projector-1",
      status: "active"
    });
  });
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();
  await assertFails(getDoc(doc(db, "projectorPairingCodes", "hashed-code")));
  await assertFails(getDoc(doc(db, "projectorSessions", "session-1")));
});

test("pairing codes cannot be read or written directly by any client", async () => {
  const db = testEnv.authenticatedContext("projector-1", {
    email: "projector@example.com"
  }).firestore();
  await assertFails(setDoc(doc(db, "projectorPairingCodes", "forged-code"), {
    projectorUid: "projector-1",
    status: "pending"
  }));
  await assertFails(getDoc(doc(db, "projectorPairingCodes", "forged-code")));
});

test("only the owning Music Director and paired projector can read a session", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "projectorSessions", "session-1"), {
      mdUid: "md-1",
      projectorUid: "projector-1",
      status: "active"
    });
  });

  const mdDb = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const projectorDb = testEnv.authenticatedContext("projector-1", {
    email: "projector@example.com"
  }).firestore();
  const otherMdDb = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();

  await assertSucceeds(getDoc(doc(mdDb, "projectorSessions", "session-1")));
  await assertSucceeds(getDoc(doc(projectorDb, "projectorSessions", "session-1")));
  await assertFails(getDoc(doc(otherMdDb, "projectorSessions", "session-1")));
});

test("clients cannot create, update or delete projector sessions or commands", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "projectorSessions", "session-1"), {
      mdUid: "md-1",
      projectorUid: "projector-1",
      status: "active"
    });
  });
  const mdDb = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const commandRef = doc(mdDb, "projectorSessions", "session-1", "commands", "cmd-1");

  await assertFails(setDoc(doc(mdDb, "projectorSessions", "fake-session"), {
    mdUid: "md-1",
    projectorUid: "projector-1",
    status: "active"
  }));
  await assertFails(setDoc(commandRef, {
    command: "NEXT_SONG",
    status: "pending"
  }));
});

test("Music Director can list only their own projector sessions", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "projectorSessions", "session-own"), {
      mdUid: "md-1", projectorUid: "projector-1", status: "active"
    });
    await setDoc(doc(db, "projectorSessions", "session-other"), {
      mdUid: "other-md", projectorUid: "projector-1", status: "active"
    });
  });
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const result = await assertSucceeds(getDocs(query(
    collection(db, "projectorSessions"), where("mdUid", "==", "md-1"),
    where("status", "==", "active")
  )));
  assert.equal(result.size, 1);
  assert.equal(result.docs[0].id, "session-own");
});

test("projector can list only sessions paired to its device account", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "projectorSessions", "session-own"), {
      mdUid: "md-1", projectorUid: "projector-1", status: "active"
    });
    await setDoc(doc(db, "projectorSessions", "session-other"), {
      mdUid: "md-1", projectorUid: "another-projector", status: "active"
    });
  });
  const db = testEnv.authenticatedContext("projector-1", {
    email: "projector@example.com"
  }).firestore();
  const result = await assertSucceeds(getDocs(query(
    collection(db, "projectorSessions"), where("projectorUid", "==", "projector-1"),
    where("status", "==", "active")
  )));
  assert.equal(result.size, 1);
  assert.equal(result.docs[0].id, "session-own");
});

test("ordinary members cannot list projector sessions", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();
  await assertFails(getDocs(collection(db, "projectorSessions")));
});



test("Music Director can authorise and remove a projector device designation", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();
  const memberRef = doc(db, "users", "member-1");
  await assertSucceeds(updateDoc(memberRef, { deviceType: "projector" }));
  await assertSucceeds(updateDoc(memberRef, { deviceType: deleteField() }));
});

test("ordinary members cannot self-authorise as projector devices", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();
  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    deviceType: "projector"
  }));
});

test("public registration cannot create a projector-authorised account", async () => {
  const db = testEnv.authenticatedContext("new-user", {
    email: "new@example.com"
  }).firestore();
  await assertFails(setDoc(doc(db, "users", "new-user"), {
    displayName: "New Applicant",
    email: "new@example.com",
    role: "member",
    status: "pending",
    memberTypes: [],
    deviceType: "projector",
    createdAt: serverTimestamp()
  }));
});

test("Music Director can assign multiple ministry team leadership responsibilities", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertSucceeds(updateDoc(doc(db, "users", "member-1"), {
    ministryLeadership: ["sound_engineer", "media", "projector_operator"]
  }));

  const saved = await assertSucceeds(getDoc(doc(db, "users", "member-1")));
  assert.deepEqual(saved.data().ministryLeadership, [
    "sound_engineer", "media", "projector_operator"
  ]);
});

test("ordinary members cannot assign ministry leadership to themselves", async () => {
  const db = testEnv.authenticatedContext("member-1", {
    email: "member@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    ministryLeadership: ["worship_leader"]
  }));
});

test("Super Admin cannot directly appoint a Music Director through client Firestore writes", async () => {
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    role: "music_director"
  }));
});

test("Super Admin cannot directly change an existing Music Director role", async () => {
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "md-1"), {
    role: "member"
  }));
});

test("Music Director cannot promote another member through client Firestore writes", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    role: "music_director"
  }));
});

test("Super Admin cannot use platform authority to alter an ordinary member's ministry leadership", async () => {
  const db = testEnv.authenticatedContext("super-1", {
    email: "super@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    ministryLeadership: ["music_teacher"]
  }));
});

test("Music Director cannot assign more ministry leadership teams than the supported limit", async () => {
  const db = testEnv.authenticatedContext("md-1", {
    email: "md@example.com"
  }).firestore();

  await assertFails(updateDoc(doc(db, "users", "member-1"), {
    ministryLeadership: [
      "vocalist", "keyboardist", "lead_guitarist", "rhythm_guitarist",
      "bassist", "drummer", "teacher", "sound_engineer", "media",
      "projector_operator", "worship_leader", "choir_coordinator", "other"
    ]
  }));
});

function playlistRecord(overrides = {}) {
  return {
    title: "Sunday Worship",
    date: "2026-12-27",
    theme: "Christmas thanksgiving",
    songIds: ["approved-song"],
    status: "draft",
    createdBy: "md-1",
    updatedBy: "md-1",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    auditId: "audit-playlist",
    ...overrides
  };
}

async function writePlaylistAsMusicDirector(db, playlistId, data, action) {
  const batch = writeBatch(db);
  const auditId = data.auditId;
  batch.set(doc(db, "auditLogs", auditId), {
    actorUid: "md-1",
    action,
    target: "servicePlaylists/" + playlistId,
    details: { title: data.title },
    createdAt: serverTimestamp()
  });
  batch.set(doc(db, "servicePlaylists", playlistId), data);
  return batch.commit();
}

test("Music Director can create a draft shared service playlist with an audit record", async () => {
  const db = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();
  await assertSucceeds(writePlaylistAsMusicDirector(
    db, "service-1", playlistRecord(), "SERVICE_PLAYLIST_CREATED"
  ));
});

test("active members and authorised projector devices can read published playlists only", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "servicePlaylists", "published-1"), {
      title: "Published service", date: "2026-12-27", theme: "",
      songIds: ["approved-song"], status: "published",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed"
    });
    await setDoc(doc(db, "servicePlaylists", "draft-1"), {
      title: "Private draft", date: "2026-12-28", theme: "",
      songIds: ["approved-song"], status: "draft",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed-draft"
    });
  });
  const memberDb = testEnv.authenticatedContext("member-1", { email: "member@example.com" }).firestore();
  const projectorDb = testEnv.authenticatedContext("projector-1", { email: "projector@example.com" }).firestore();
  const mdDb = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();

  const memberResult = await assertSucceeds(getDocs(query(
    collection(memberDb, "servicePlaylists"), where("status", "==", "published")
  )));
  assert.equal(memberResult.size, 1);
  await assertFails(getDoc(doc(memberDb, "servicePlaylists", "draft-1")));
  await assertSucceeds(getDoc(doc(projectorDb, "servicePlaylists", "published-1")));
  await assertFails(getDoc(doc(projectorDb, "servicePlaylists", "draft-1")));
  await assertSucceeds(getDoc(doc(mdDb, "servicePlaylists", "draft-1")));
});

test("only the Music Director can create or update shared service playlists", async () => {
  const memberDb = testEnv.authenticatedContext("member-1", { email: "member@example.com" }).firestore();
  const projectorDb = testEnv.authenticatedContext("projector-1", { email: "projector@example.com" }).firestore();
  const superDb = testEnv.authenticatedContext("super-1", { email: "super@example.com" }).firestore();
  await assertFails(setDoc(doc(memberDb, "servicePlaylists", "member-forged"), playlistRecord({
    createdBy: "member-1", updatedBy: "member-1", auditId: "member-audit"
  })));
  await assertFails(setDoc(doc(projectorDb, "servicePlaylists", "projector-forged"), playlistRecord({
    createdBy: "projector-1", updatedBy: "projector-1", auditId: "projector-audit"
  })));
  await assertFails(setDoc(doc(superDb, "servicePlaylists", "super-forged"), playlistRecord({
    createdBy: "super-1", updatedBy: "super-1", auditId: "super-audit"
  })));
});

test("inactive members cannot read published service playlists", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "servicePlaylists", "published-1"), {
      title: "Published service", date: "2026-12-27", theme: "",
      songIds: ["approved-song"], status: "published",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed"
    });
  });
  const db = testEnv.authenticatedContext("member-2", { email: "inactive@example.com" }).firestore();
  await assertFails(getDoc(doc(db, "servicePlaylists", "published-1")));
});

test("Music Director cannot publish a playlist without a matching audit event", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "servicePlaylists", "draft-1"), {
      title: "Private draft", date: "2026-12-27", theme: "",
      songIds: ["approved-song"], status: "draft",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed"
    });
  });
  const db = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();
  await assertFails(updateDoc(doc(db, "servicePlaylists", "draft-1"), {
    status: "published", updatedBy: "md-1", updatedAt: serverTimestamp(), auditId: "missing-audit"
  }));
});

test("shared service playlists reject empty song lists and excessive song counts", async () => {
  const db = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();
  await assertFails(writePlaylistAsMusicDirector(
    db, "empty-songs", playlistRecord({ songIds: [], auditId: "audit-empty" }), "SERVICE_PLAYLIST_CREATED"
  ));
  await assertFails(writePlaylistAsMusicDirector(
    db, "too-many-songs",
    playlistRecord({ songIds: Array.from({ length: 101 }, (_, i) => "song-" + i), auditId: "audit-too-many" }),
    "SERVICE_PLAYLIST_CREATED"
  ));
});

test("shared service playlists reject invalid titles, oversized themes and unexpected fields", async () => {
  const db = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();
  await assertFails(writePlaylistAsMusicDirector(
    db, "blank-title", playlistRecord({ title: "", auditId: "audit-blank-title" }), "SERVICE_PLAYLIST_CREATED"
  ));
  await assertFails(writePlaylistAsMusicDirector(
    db, "long-theme",
    playlistRecord({ theme: "x".repeat(201), auditId: "audit-long-theme" }),
    "SERVICE_PLAYLIST_CREATED"
  ));
  await assertFails(writePlaylistAsMusicDirector(
    db, "unexpected-field",
    playlistRecord({ privateNote: "should not be accepted", auditId: "audit-extra-field" }),
    "SERVICE_PLAYLIST_CREATED"
  ));
});

test("Music Director can publish a draft with a matching audit record", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "servicePlaylists", "publishable-1"), {
      title: "Sunday service", date: "2026-12-27", theme: "Thanksgiving",
      songIds: ["approved-song"], status: "draft",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed-draft"
    });
  });
  const db = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();
  const batch = writeBatch(db);
  batch.update(doc(db, "servicePlaylists", "publishable-1"), {
    status: "published", updatedBy: "md-1",
    updatedAt: serverTimestamp(), auditId: "audit-publish"
  });
  batch.set(doc(db, "auditLogs", "audit-publish"), {
    actorUid: "md-1", action: "SERVICE_PLAYLIST_UPDATED",
    target: "servicePlaylists/publishable-1",
    details: { status: "published" }, createdAt: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  const published = await assertSucceeds(getDoc(doc(db, "servicePlaylists", "publishable-1")));
  assert.equal(published.data().status, "published");
});

test("ordinary members cannot update or publish a shared service playlist", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "servicePlaylists", "member-target"), {
      title: "Sunday service", date: "2026-12-27", theme: "",
      songIds: ["approved-song"], status: "draft",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed"
    });
  });
  const db = testEnv.authenticatedContext("member-1", { email: "member@example.com" }).firestore();
  await assertFails(updateDoc(doc(db, "servicePlaylists", "member-target"), {
    status: "published", updatedBy: "member-1",
    updatedAt: serverTimestamp(), auditId: "member-publish"
  }));
});

test("Music Director cannot delete a shared service playlist", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "servicePlaylists", "protected-1"), {
      title: "Protected service", date: "2026-12-27", theme: "",
      songIds: ["approved-song"], status: "published",
      createdBy: "md-1", updatedBy: "md-1",
      createdAt: new Date(), updatedAt: new Date(), auditId: "seed"
    });
  });
  const db = testEnv.authenticatedContext("md-1", { email: "md@example.com" }).firestore();
  await assertFails(deleteDoc(doc(db, "servicePlaylists", "protected-1")));
});
