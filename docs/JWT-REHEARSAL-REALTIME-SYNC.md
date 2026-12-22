# JWT Rehearsal Realtime Synchronisation Contract

Status: implementation specification; not deployed and not connected to a live Firebase project.

## Purpose

Define the Firestore contract for authenticated, cross-device MD cue broadcasts while retaining local/offline rehearsal. The Music Director remains the only writer of official session cues. Musicians receive read-only updates.

## Firestore layout

`rehearsalSessions/{sessionId}`
- `churchId`: fixed JWT workspace identifier, `tag-jrc`
- `songTitle`: string, max 160 characters
- `status`: `active` or `ended`
- `tempo`: integer, 30–240
- `currentSection`: string, max 100
- `currentChord`: string, max 40
- `instruction`: string, max 500
- `createdBy`: authenticated UID of the MD
- `createdAt`: server timestamp
- `updatedAt`: server timestamp
- `endedAt`: server timestamp or null

`rehearsalSessions/{sessionId}/cues/{cueId}`
- `sequence`: monotonically increasing integer
- `type`: `start`, `cue`, or `end`
- `section`, `chord`, `instruction`, `tempo`
- `createdBy`: authenticated UID of the MD
- `createdAt`: server timestamp

## Access-control assumptions

JWT user profiles are expected at `users/{uid}` with `role` and `status` fields. The rules below intentionally fail closed if this existing profile schema differs. Verify it against the live application before deployment.

- Only an authenticated, active user with role `music_director` may create/update/end sessions.
- Only active JWT members may read active session state and cues.
- Clients cannot write cue history as musicians.
- Session owner cannot be changed after creation.
- No unauthenticated access.
- Never trust a role value supplied by the client.

## Firestore Rules proposal

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }
    function activeMember() {
      return signedIn()
        && exists(/databases/$(database)/documents/users/$(request.auth.uid))
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.status == 'active';
    }
    function isMD() {
      return activeMember()
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'music_director';
    }
    match /rehearsalSessions/{sessionId} {
      allow read: if activeMember();
      allow create: if isMD()
        && request.resource.data.createdBy == request.auth.uid
        && request.resource.data.churchId == 'tag-jrc'
        && request.resource.data.status == 'active'
        && request.resource.data.tempo is int
        && request.resource.data.tempo >= 30
        && request.resource.data.tempo <= 240;
      allow update: if isMD()
        && resource.data.createdBy == request.auth.uid
        && request.resource.data.createdBy == resource.data.createdBy
        && request.resource.data.churchId == resource.data.churchId
        && request.resource.data.tempo is int
        && request.resource.data.tempo >= 30
        && request.resource.data.tempo <= 240
        && request.resource.data.diff(resource.data).affectedKeys()
          .hasOnly(['songTitle','status','tempo','currentSection','currentChord','instruction','updatedAt','endedAt']);
      allow delete: if false;

      match /cues/{cueId} {
        allow read: if activeMember();
        allow create: if isMD()
          && get(/databases/$(database)/documents/rehearsalSessions/$(sessionId)).data.createdBy == request.auth.uid
          && request.resource.data.createdBy == request.auth.uid
          && request.resource.data.sequence is int
          && request.resource.data.tempo is int
          && request.resource.data.tempo >= 30
          && request.resource.data.tempo <= 240
          && request.resource.data.type in ['start','cue','end'];
        allow update, delete: if false;
      }
    }
  }
}
```

## Client integration sequence

1. Wait for Firebase Auth state resolution; do not initialise a session before authentication.
2. Load the member profile from the authoritative Firestore profile document.
3. Require active profile and exact MD role for control desk actions.
4. Create a session with server timestamps and a cryptographically random document ID.
5. Subscribe musicians to the session document and cues ordered by `sequence`.
6. Render the latest snapshot as read-only UI; ignore snapshots for ended sessions.
7. On network loss, clearly mark the UI offline and retain the last received cue only as stale display data. Do not queue or replay privileged MD writes automatically.
8. On reconnect, re-read auth and profile status before restoring subscriptions or enabling controls.
9. End the session explicitly; enforce expiry/cleanup with a trusted backend or scheduled function rather than trusting device clocks.

## Important implementation notes

- This contract is not a substitute for testing the real user-profile schema and security rules in Firebase Emulator Suite.
- Firestore rules do not provide a safe server-side monotonic sequence guarantee by themselves. For strict cue ordering and anti-replay, use a trusted callable/HTTPS function to allocate sequence numbers and validate session ownership.
- Firestore rules cannot enforce a trusted expiry based solely on client-provided timestamps. Use server timestamps and a backend expiry process.
- The client must never embed service-account credentials or Admin SDK secrets.
- Keep BroadcastChannel as an optional same-device fallback, not as proof of cross-device sync.
- Do not deploy these rules until the actual user schema, role naming, member status values and existing rules have been reconciled.
