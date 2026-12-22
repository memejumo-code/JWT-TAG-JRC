# JWT Branch Integration Plan

## Purpose

This document records the repository branch comparison completed on 22 December 2026. It is a safe integration plan, not approval to merge or deploy.

## Branch relationship findings

Repository default branch: `main`.

Comparisons against `main` showed all five feature branches were ahead of main and not behind it at the time of review:

- `feature/member-development-foundation`: 21 commits ahead.
- `feature/general-rehearsal-programmes`: 39 commits ahead.
- `feature/jwt-teacher-management-hardening`: 86 commits ahead.
- `feature/offline-bible-library`: 35 commits ahead.
- `feature/computer-studio-phase-1`: 177 commits ahead.

Pairwise comparisons establish this ancestry:

1. `feature/member-development-foundation` is an ancestor of `feature/general-rehearsal-programmes` (18 commits ahead).
2. `feature/general-rehearsal-programmes` is an ancestor of `feature/jwt-teacher-management-hardening` (47 commits ahead).
3. `feature/member-development-foundation` is an ancestor of `feature/offline-bible-library` (14 commits ahead).
4. `feature/offline-bible-library` and `feature/general-rehearsal-programmes` have diverged.
5. `feature/computer-studio-phase-1` and `feature/jwt-teacher-management-hardening` have diverged substantially (177 commits unique to Computer Studio and 86 unique to teacher-management at comparison time).

## Recommended integration sequence

### Track A — member development and rehearsal

Use `feature/jwt-teacher-management-hardening` as the current cumulative candidate for:

- member development foundation;
- general rehearsal programmes;
- teacher appointment and assessment;
- points and recognition;
- notifications;
- development monitoring.

Do not merge it into `main` until a review of its complete cumulative diff, hosting configuration and Firebase rules is complete.

### Track B — offline Bible library

The Bible branch is based on the member-development foundation, not the later general-rehearsal/teacher branch. Integrate its Bible-specific files and required service-worker/projector changes into a new integration branch based on the cumulative candidate. Resolve shared-file changes deliberately; do not merge the entire branch blindly.

Likely shared files requiring manual review include:

- `music-director/studio.html`
- `music-director/projector.html`
- `sw.js`
- `firebase.json`
- `firestore.rules.proposed`
- `functions/index.js`

### Track C — Computer Studio

Computer Studio is a separate, heavily diverged line. Treat it as a feature port/reconciliation project, not a direct merge. Compare and selectively port its studio, projector, song-library, design-system, build and hosting changes onto the cumulative integration branch.

Shared files requiring careful reconciliation include:

- `firebase.json`
- `firestore.rules.proposed`
- `functions/index.js`
- `login.html`
- `member-dashboard.html`
- `music-director/studio.html`
- `music-director/projector.html`
- `package.json`
- `sw.js`
- `tests/firestore.rules.test.mjs`

## Validation gates

1. Preserve a no-deployment integration branch and keep `main` unchanged.
2. Integrate one feature track at a time.
3. Run the full emulator suite after each integration, including core Firestore, projector, teacher, points and notifications.
4. Review all Firebase Hosting rewrites/ignore rules, Firestore rules, Storage rules, indexes and Functions exports together.
5. Verify no duplicate callable function names, incompatible Firestore paths, stale service-worker cache entries or broken navigation.
6. Run Android/mobile and desktop browser smoke tests with approved test accounts.
7. Only after staging passes, prepare a pull request to `main`. Production deployment requires separate explicit approval.

## Current validation evidence

The expanded GitHub Actions workflow passed on commit `aaa17f169a3ee4bcdfd78abeff0a6a07e47386e0`. It validated Cloud Functions syntax, core Firestore rules, projector functions, teacher/points/notification rules and teacher assessment workflows.

This is automated emulator validation only. It does not establish production Firebase readiness or browser/projector runtime acceptance.

## Safety decision

No branches were merged, no branch refs were force-updated, and no Firebase deployment was performed during this audit.
