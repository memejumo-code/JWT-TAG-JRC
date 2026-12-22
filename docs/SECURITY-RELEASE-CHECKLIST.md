# JWT Security and Release Readiness Checklist

This checklist applies to the hybrid offline/online JWT application. It does not authorize deployment or production configuration changes.

## Required before production use

- [ ] Register a Firebase App Check web app provider for the deployed JWT domains.
- [ ] Add the actual App Check site key to the client configuration and initialize App Check before any callable Functions are used.
- [ ] Confirm App Check tokens are accepted from the production web/PWA origin.
- [ ] Keep callable Functions App Check enforcement enabled. Do not disable enforcement to work around missing client tokens.
- [ ] Verify Firebase Authentication authorized domains and sign-in providers.
- [ ] Deploy and verify `firestore.rules.proposed` only after a separate approved release.
- [ ] Deploy `firestore.indexes.json` and wait for required indexes to finish building before enabling projector session queries.
- [ ] Confirm the production Functions region matches the client region configuration.
- [ ] Review Firebase billing, quotas, backups and recovery procedures.

## Offline and data-integrity checks

- [ ] Test two Music Director devices editing the same song from the same cloud base version.
- [ ] Confirm the second stale edit is retained as a conflict rather than silently overwriting the first.
- [ ] Confirm the explicit, confirmed MD conflict-resolution action behaves as intended.
- [ ] Test sign-out/sign-in with a different account on the same browser profile; queued edits must not cross account boundaries.
- [ ] Test offline queue recovery after browser restart and network restoration.
- [ ] Export a song-library backup and validate restore in a non-production test environment.

## Projector checks

- [ ] Pair a projector and verify only one active session per Music Director and per projector device.
- [ ] Replace the Music Director and confirm outgoing sessions are revoked.
- [ ] Revoke a session while commands are pending and confirm queued commands do not execute.
- [ ] Test command acknowledgement, retry after reconnect and session expiry.
- [ ] Confirm projector media remains available offline on the intended device.

## Release controls

- [ ] Run the GitHub quality-check workflow successfully on the exact release commit.
- [ ] Complete browser/device acceptance testing on the supported projector and Music Director devices.
- [ ] Review the final diff and backup/recovery procedure.
- [ ] Obtain explicit approval before merging to `main` or deploying Firebase rules, indexes or Functions.
