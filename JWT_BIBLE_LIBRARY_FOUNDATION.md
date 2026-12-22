# JWT Bible Library — Offline Foundation

## Approved product scope
The JWT Bible Library is a bilingual scripture module for the projector operator and authorised ministry users.

- English: NIV, NKJV, World English Bible (WEB)
- Swahili: Swahili Union Version (SUV), Biblia Habari Njema (BHN)
- Canon: standard 66-book Protestant canon for all five selected editions.
- Core capabilities: translation selection, book/chapter/verse navigation, passage search, projector hand-off, side-by-side English/Swahili reading, offline package installation and integrity checks.

## Copyright and distribution gate
An in-app download is still a reproduction and distribution of the Bible text. It does not bypass copyright.

| Translation | Initial status | Release condition |
|---|---|---|
| WEB | Public-domain candidate | Verify the exact source/package and preserve text and attribution/name conditions. |
| NIV | Restricted | Obtain written permission/licence for complete offline app distribution and caching. |
| NKJV | Restricted | Obtain written permission/licence for complete offline app distribution and caching. |
| SUV | Restricted | Obtain written permission/licence from the relevant rights holder(s). |
| BHN | Restricted | Obtain written permission/licence from the relevant rights holder(s). |

Do not scrape, bundle, mirror, or redistribute text from websites or third-party apps. Do not treat permission to quote or project selected verses as permission to distribute a complete offline copy.

## Offline architecture
- Store approved translation packages in IndexedDB, not localStorage.
- Keep a versioned manifest with translation ID, language, canon, source, version, checksum, package size, licence status, copyright holder, required attribution, and installation date.
- Verify package checksum before marking it installed.
- Provide explicit download, update, remove, and storage-usage controls.
- The projector operator device must hold its own installed package for fully offline projection.
- Keep scripture data separate from song data and existing projector remote-control messages.
- Never fetch copyrighted text unless the applicable licence explicitly permits the proposed use.
- Do not expose download controls for a translation whose rights status is not approved.

## Integration sequence
1. Add the Bible Library shell and rights-aware catalogue.
2. Confirm the existing projector display entry point and integrate passage hand-off without changing song projection.
3. Verify an authorised WEB source/package and implement IndexedDB installation and offline passage reading.
4. Secure written permissions and add NIV, NKJV, SUV and BHN packages only after approval.
5. Test online install, checksum failure, update, removal, offline restart, projector hand-off, and bilingual display.

## Current implementation boundary
This foundation does not contain Bible text, does not download from unofficial sources, and does not claim that restricted editions are licensed. It is not a production deployment.


## WEB package implementation added
- Source selected: eBible.org's World English Bible Updated, source identifier `engwebp` / catalogue abbreviation `WEBP`; this edition omits the Deuterocanon/Apocrypha and therefore matches the 66-book canon.
- Official USFM archive: `https://www.ebible.org/Scriptures/engwebp_usfm.zip`.
- `bible-library.html` provides the translation catalogue, local archive import, offline reader, passage search and projector hand-off.
- `bible-library.js` unpacks the selected USFM ZIP in the browser using native ZIP/DecompressionStream support, extracts the 66 book files, stores parsed verse text in IndexedDB, and records a SHA-256 digest for the imported archive.
- The digest is recorded locally; unless eBible publishes a trusted expected digest, this is not a cryptographic proof that the archive came from eBible. The operator must download the archive from the official eBible.org link.
- The Bible reader sends the selected WEB passage over the existing `jwt_projector_v1` BroadcastChannel. Open the projector screen first, then open the Bible Library and send a passage. The existing projector renderer handles the scripture lines; no song records are modified.
- Music Director Studio and the projector console now link to the Bible Library. The service worker app-shell cache includes the Bible page, script, and projector console.

## Verification status
- GitHub commits and file contents have been checked on `feature/offline-bible-library`.
- The archive import has not yet been run against a real downloaded eBible ZIP in a browser, and projector display has not yet been live-tested.
- No Firebase deployment, production deployment, or merge to the production branch has occurred.
