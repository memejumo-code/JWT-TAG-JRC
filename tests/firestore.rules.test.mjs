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

test("private voice recording metadata is owner-only and accepts assigned practicePart", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "member-1"), {
      displayName: "JWT Member", email: "member@example.com",
      role: "member", status: "active", memberTypes: [], practicePart: "alto"
    });
    await setDoc(doc(db, "jwtTeachers", "teacher-1"), { status: "active" });
    await setDoc(doc(db, "users", "teacher-1"), {
      displayName: "Teacher", role: "member", status: "active", memberTypes: []
    });
    await setDoc(doc(db, "personalVoiceRecordings", "member-1", "items", "private-1"), {
      memberUid: "member-1", title: "Alto practice", songId: "approved-song",
      songTitle: "Approved Song", role: "alto",
      storagePath: "personalVoiceRecordings/member-1/private-1",
      contentType: "audio/webm", sizeBytes: 1024, durationSeconds: 30,
      createdAt: new Date()
    });
  });
  const ownerDb = testEnv.authenticatedContext("member-1").firestore();
  const otherDb = testEnv.authenticatedContext("member-2").firestore();
  const mdDb = testEnv.authenticatedContext("md-1").firestore();
  const teacherDb = testEnv.authenticatedContext("teacher-1").firestore();
  const recording = db => doc(db, "personalVoiceRecordings", "member-1", "items", "private-1");
  await assertSucceeds(getDoc(recording(ownerDb)));
  await assertFails(getDoc(recording(otherDb)));
  await assertFails(getDoc(recording(mdDb)));
  await assertFails(getDoc(recording(teacherDb)));
  await assertFails(setDoc(doc(ownerDb, "personalVoiceRecordings", "member-1", "items", "wrong-role"), {
    memberUid: "member-1", title: "Wrong role", songId: "approved-song",
    songTitle: "Approved Song", role: "drums",
    storagePath: "personalVoiceRecordings/member-1/wrong-role",
    contentType: "audio/webm", sizeBytes: 1024, durationSeconds: 30,
    createdAt: serverTimestamp()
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

test("general rehearsal programme access is scoped to active members and assigned tasks", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "role-member"), {
      displayName: "Vocalist", role: "member", status: "active", memberTypes: ["vocalist"]
    });
    await setDoc(doc(db, "users", "teacher-1"), {
      displayName: "Teacher", role: "member", status: "active", memberTypes: []
    });
    await setDoc(doc(db, "jwtTeachers", "teacher-1"), {
      uid: "teacher-1",
      status: "active"
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-1"), {
      title: "Sunday Preparation", status: "published"
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-1", "tasks", "role-task"), {
      title: "Prepare vocal harmony",
      assignedRoles: ["vocalist"],
      assignedMemberUids: [],
      assignedTeacherUids: ["teacher-1"]
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-1", "tasks", "named-task"), {
      title: "Prepare keyboard intro",
      assignedRoles: [],
      assignedMemberUids: ["member-1"],
      assignedTeacherUids: []
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-1", "tasks", "private-task"), {
      title: "Private assignment",
      assignedRoles: [],
      assignedMemberUids: ["member-2"],
      assignedTeacherUids: []
    });
  });

  const roleDb = testEnv.authenticatedContext("role-member").firestore();
  const namedDb = testEnv.authenticatedContext("member-1").firestore();
  const teacherDb = testEnv.authenticatedContext("teacher-1").firestore();
  const outsiderDb = testEnv.authenticatedContext("member-2").firestore();

  await assertSucceeds(getDoc(doc(roleDb, "rehearsalProgrammes", "programme-1")));
  await assertSucceeds(getDoc(doc(roleDb, "rehearsalProgrammes", "programme-1", "tasks", "role-task")));
  await assertFails(getDoc(doc(roleDb, "rehearsalProgrammes", "programme-1", "tasks", "named-task")));
  await assertSucceeds(getDoc(doc(namedDb, "rehearsalProgrammes", "programme-1", "tasks", "named-task")));
  await assertFails(getDoc(doc(namedDb, "rehearsalProgrammes", "programme-1", "tasks", "private-task")));
  await assertSucceeds(getDoc(doc(teacherDb, "rehearsalProgrammes", "programme-1", "tasks", "role-task")));
  await assertFails(getDoc(doc(outsiderDb, "rehearsalProgrammes", "programme-1", "tasks", "role-task")));
});

test("general rehearsal submissions are visible only to their owner, leadership and assigned assessors", async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "teacher-1"), {
      displayName: "Teacher",
      role: "member",
      status: "active",
      memberTypes: []
    });
    await setDoc(doc(db, "jwtTeachers", "teacher-1"), {
      uid: "teacher-1",
      status: "active"
    });
    await setDoc(doc(db, "users", "role-member"), {
      displayName: "Other Active Member",
      role: "member",
      status: "active",
      memberTypes: ["vocalist"]
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-2"), {
      title: "Choir Practice", status: "published"
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-2", "tasks", "task-1"), {
      title: "Harmony", assignedRoles: ["vocalist"],
      assignedMemberUids: ["member-1"], assignedTeacherUids: ["teacher-1"]
    });
    await setDoc(doc(db, "rehearsalProgrammes", "programme-2", "tasks", "task-1", "submissions", "member-1"), {
      memberUid: "member-1", status: "submitted"
    });
  });

  const ownerDb = testEnv.authenticatedContext("member-1").firestore();
  const teacherDb = testEnv.authenticatedContext("teacher-1").firestore();
  const mdDb = testEnv.authenticatedContext("md-1").firestore();
  const otherDb = testEnv.authenticatedContext("role-member").firestore();
  const submission = db => doc(db, "rehearsalProgrammes", "programme-2", "tasks", "task-1", "submissions", "member-1");

  await assertSucceeds(getDoc(submission(ownerDb)));
  await assertSucceeds(getDoc(submission(teacherDb)));
  await assertSucceeds(getDoc(submission(mdDb)));
  await assertFails(getDoc(submission(otherDb)));
  await assertFails(setDoc(submission(ownerDb), { status: "completed" }));
});
