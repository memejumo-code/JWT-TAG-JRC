# JWT Member Development Foundation

Status: design baseline for implementation; not a production deployment.

## 1. Core decisions

- A Firebase Authentication UID is the permanent identity key for one JWT member.
- The first successful sign-in creates a server-controlled `firstSignInAt` timestamp once. Later sign-ins must never overwrite it.
- The same UID and member profile are reused when a member returns. Reactivation changes membership status; it does not create a new identity or reset development history.
- Members cannot clear or delete official development history.
- Personal rehearsal and General Rehearsal are separate modules with separate data and visibility rules.
- Personal recordings are private by default. A member may explicitly share a recording with a named teacher or the MD.
- The MD controls ordinary membership status and decides whether to initiate an account-deletion request. Deletion is a privileged, audited server-side workflow, not a client-side Firestore delete.
- Historical records must not be silently erased. Retention, privacy requests and any legally required deletion/anonymisation must be handled by an explicit policy and audited process.

## 2. Member profile

Collection: `users/{uid}`

Suggested fields:
- `displayName`, `email`, `role`, `status`, `memberTypes`
- `createdAt`: registration time
- `firstSignInAt`: immutable first authenticated sign-in
- `lastSignInAt`: updated on successful sign-in
- `lastSeenAt`: optional activity heartbeat, rate-limited
- `membershipStatus`: use existing status field values: pending, active, rejected, inactive
- `activatedAt`, `deactivatedAt`, `reactivatedAt`: lifecycle timestamps
- `identityVersion`: schema version for safe migration

Do not store passwords in Firestore. Firebase Authentication remains the credential authority.

## 3. Append-only development history

Collection: `memberActivity/{uid}/events/{eventId}`

Suggested event fields:
- `eventType`: sign_in, personal_practice_started, personal_practice_completed, general_task_assigned, general_task_submitted, teacher_assessment, membership_activated, membership_deactivated, membership_reactivated
- `occurredAt`: server timestamp when accepted
- `recordedAt`: server timestamp
- `actorUid`: authenticated member or authorised leader
- `visibility`: member_only, leadership_summary, shared_with_teacher, official
- `source`: online or offline_sync
- `sessionId` / `taskId` / `programmeId`: optional references
- `durationSeconds`: optional validated practice duration
- `metadata`: minimal, non-sensitive structured details

Events are append-only: no client update or delete. Offline events should be queued locally with a stable event ID and uploaded idempotently when online. The server must validate ownership, timestamps, event types and duplicate IDs. Do not trust the device clock as the authoritative server timestamp.

## 4. Rehearsal modules

### Personal Rehearsal

Collection: `personalPracticeSessions/{uid}/sessions/{sessionId}`

- Owned and readable by the member.
- Tracks selected song/arrangement, role, start/end time, duration and self-reflection.
- The member can view their own progress and practice history.
- Leadership may receive a minimal activity summary for encouragement and follow-up, subject to role and visibility rules.
- A teacher/MD cannot read a private voice recording unless the member explicitly shares it.

Voice files should be stored in Firebase Storage under a UID-scoped path. Firestore metadata should record owner, storage path, creation time, sharing state and expiry/retention policy. Never expose a public download URL for private recordings.

### General Rehearsal / Proposed Programme

Collections:
- `rehearsalProgrammes/{programmeId}`
- `rehearsalProgrammes/{programmeId}/tasks/{taskId}`
- `rehearsalSubmissions/{submissionId}`

Programme fields: title, description, createdBy, startAt, deadlineAt, status, createdAt, updatedAt.

Task fields: title, instructions, assignedUids or assignedRoles, linkedSongId, referenceResources, startAt, dueAt, requiredEvidence, createdBy.

Submission fields: programmeId, taskId, memberUid, status (not_started, practising, submitted, completed, needs_revision, overdue), submittedAt, assessedBy, assessment, feedback, updatedAt.

Members read only programmes/tasks assigned to them and their own submissions. MD manages the official programme. Assigned teachers manage only tasks and assessments within their delegated role/team scope.

## 5. Membership lifecycle and account deletion

Normal lifecycle:
1. pending
2. active
3. inactive (membership paused or member has left)
4. active again (reactivation of the same UID)

Account deletion is a separate, high-impact workflow:
- MD may initiate and approve the organisational decision.
- Require a reason, explicit confirmation and an immutable audit event.
- Use a trusted Cloud Function; never permit client-side deletion of `users/{uid}`.
- Disable/revoke authentication access as appropriate.
- Apply a documented retention and privacy policy to activity records, assessments and voice recordings.
- Where deletion is legally required, delete or anonymise personal data through a controlled process while retaining only records that can lawfully be retained.
- Keep a non-identifying tombstone or audit reference only where permitted and necessary.
- A deleted identity must not be silently recreated as a fresh account that loses the prior history; re-registration/recovery must be an explicit administrator-reviewed process.

The MD's decision authority does not override applicable privacy law or an individual's data-subject rights.

## 6. Role and access model

- Member: own profile, own private practice, own progress, assigned general tasks.
- Assigned teacher: scoped task management and assessment; only explicitly shared recordings.
- Ministry leader: only assigned team summaries and delegated programme tasks.
- Music Director: full operational membership, programme and development oversight.
- Super Admin: platform governance and technical administration; no automatic access to private voice recordings.
- Trusted server functions: privileged lifecycle operations, event validation and audit creation.

Use custom claims only for coarse platform roles where appropriate; verify current Firestore profile status for membership access. Do not trust role values supplied by clients.

## 7. Offline-first behaviour

- Cache app shell and approved learning resources.
- Queue practice events locally using unique event IDs.
- Sync when connectivity returns; server validates and deduplicates.
- Show a clear pending-sync state to the member.
- Never show an event as permanently saved until the server confirms it.
- Do not cache private voice recordings in shared or publicly accessible locations.
- On account deactivation, block new authenticated cloud writes; pending offline events must be rejected or handled through a defined reactivation/support flow.

## 8. Implementation order

1. Add server-controlled first-sign-in and activity event creation.
2. Add append-only Firestore rules and emulator tests.
3. Add Personal Rehearsal session tracking and member progress view.
4. Add private voice recording storage and explicit sharing.
5. Add General Rehearsal programme/task workflows.
6. Add MD/teacher monitoring, notifications and scoped permissions.
7. Add membership deactivation/reactivation and audited deletion workflow.
8. Test online/offline synchronisation, role boundaries and data retention before deployment.

## 9. Release safeguards

- Do not deploy proposed rules until emulator tests pass.
- Do not test real registration against production until Firestore rules and Auth configuration are confirmed.
- Never use localStorage as the authoritative history store.
- Do not expose private recording URLs or private practice details to leaders by default.
- Add automated tests for member isolation, teacher scope, MD authority, immutable event records, duplicate offline sync and inactive-account denial.


## 10. General Rehearsal Programme Manager — implementation milestone
The first General Rehearsal workflow is implemented on branch `feature/general-rehearsal-programmes`.

### Programme and task model
- `rehearsalProgrammes/{programmeId}`: published programme metadata, creator, creation/update timestamps and task count.
- `rehearsalProgrammes/{programmeId}/tasks/{taskId}`: task instructions, optional approved song, deadline, assigned member UIDs, assigned ministry roles, and assigned teacher/assessor UIDs.
- `rehearsalProgrammes/{programmeId}/tasks/{taskId}/submissions/{memberUid}`: per-member progress and assessment record. Members cannot directly write this document; callable functions validate all state transitions.

### Workflow
- Music Director publishes a programme with up to 30 tasks.
- Each task can be assigned to named active members, ministry roles, or both; an active member can also be designated as a task assessor.
- Members see only tasks assigned to their account or assigned role, and can mark tasks practising or submit them for review.
- Music Director and specifically assigned assessors can see the relevant submissions and mark them completed or request revision with feedback.
- Task practice, submission and assessment create server-written activity events.
- Deadline status is derived by the client; it is not a server-authenticated attendance or competence measure.

### Security
- Programme/task/submission writes are callable-only through Cloud Functions.
- Firestore rules restrict task reads to leadership, assigned members/roles, and assigned assessors.
- Submission reads are limited to the member, leadership, or the task's assigned assessor.
- The callable validates active membership, assignment scope, approved songs, task bounds and assessment authority.

### Current limitations / verification
- Programme publishing is immediately published; draft editing, programme archival, reassignment, and task editing are not yet implemented.
- Teacher/assessor assignment is per task and currently accepts any active non-projector account selected by the Music Director; the app does not yet have a separate formal teacher role.
- No emulator or real-account test has been run. Cloud Functions and Firestore rules must be tested together before deployment.
- This branch is separate from the Bible Library branch and has not been merged or deployed.
