# JWT Points & Recognition Policy — Phase 6

## Purpose
Recognise consistent preparation, completion of assigned ministry work, and assessed development. Points are an encouragement tool, not a measure of spiritual worth, talent, popularity, or commitment.

## Initial award schedule
| Qualifying activity | Award |
|---|---:|
| Complete a personal practice session | 2 points |
| Submit an assigned general rehearsal task | 5 points |
| Task assessed as completed by the Music Director or an appointed teacher | 10 points |

## Integrity and privacy controls
- Awards are written by trusted Cloud Functions, never directly by member devices.
- Each qualifying practice session and each task award has a stable ledger event ID to prevent duplicate awards.
- Revision requests do not earn completion points. A task earns completion points only when an authorised assessor marks it completed.
- Points are not deducted for missed practice, low ratings, or revision requests.
- Practice song titles, roles, recordings, and private notes are not published in recognition views.
- Individual balances and ledger events are visible to the member and authorised leadership only.
- No public leaderboard or public ranking is enabled in this phase.

## Important limitation
The current practice award is per completed session. A daily cap, duration threshold, and anomaly review should be introduced after usage data is observed, before points are used for competitions or public awards.

## Next validation
Test duplicate award protection, ownership rules, task reassessment paths, and member/leadership read access in the Firebase Emulator before deploying the proposed rules or functions.
