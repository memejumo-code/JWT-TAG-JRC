# JWT Phase 8 — Integration, Testing and Release Gates

## Automated validation
The GitHub Actions workflow `.github/workflows/jwt-validation.yml` runs on pushes to the development branch and pull requests. It installs Node 20 dependencies, checks Cloud Functions syntax, and runs the teacher/security and function emulator suites.

## Required pre-release gates
- [ ] GitHub Actions validation passes on the exact release commit.
- [ ] Firestore rules tests cover member ownership, teacher appointment permissions, private points, and private notifications.
- [ ] Functions emulator tests cover teacher assessment, points ledger writes, and notification creation.
- [ ] Review the complete Firestore rules and Storage rules before deployment; confirm the production Firebase project ID.
- [ ] Confirm App Check configuration and authorised production domains.
- [ ] Confirm Firebase Authentication sign-in and account recovery on Android and desktop.
- [ ] Confirm all pages use the intended Firebase project and the same production region, `africa-south1`.
- [ ] Test the Music Director, appointed teacher, ordinary member, and projector roles separately.
- [ ] Verify private voice recordings and personal rehearsal data remain inaccessible to leadership unless an explicit sharing feature is later approved.
- [ ] Test notification delivery and read acknowledgement with at least two separate member accounts.
- [ ] Test points idempotency, especially repeated task submissions and completed assessments.
- [ ] Test the projector pairing, command acknowledgement, and session revocation flow.
- [ ] Test responsive layouts on Android Chrome and a desktop browser.
- [ ] Back up production Firestore data and current deployed rules before release.
- [ ] Deploy to a staging Firebase project first; run the smoke tests below before production.

## Manual staging smoke test
1. Sign in as Music Director and publish a programme with a named member, a role assignment, a deadline, and an appointed teacher.
2. Sign in as each assigned member and verify that only assigned tasks are visible and the assignment notification appears.
3. Submit a task; confirm the assigned teacher receives a notification.
4. Sign in as the appointed teacher, assess the task with a valid rating, and confirm the member receives the outcome notification.
5. Confirm the member's points balance and immutable ledger reflect the expected awards exactly once.
6. Sign in as a different member and confirm the first member's notifications, points, practice sessions, and voice recording metadata cannot be read.
7. Sign in as Music Director and verify the development monitor contains aggregate activity only, not private recording content.
8. Verify projector pairing and revoke the session; confirm the projector can no longer receive commands.

## Deployment status
Adding CI configuration and tests does not deploy Firebase services. Production deployment remains blocked until the release gates are checked and the target Firebase project is explicitly confirmed.
