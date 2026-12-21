# JWT Firebase Hosting setup

## Hosting target
Firebase Hosting serves the public web application from the generated `public/` directory. The directory is built from an explicit allowlist by `npm run build:hosting`; repository tests, source rules, Cloud Functions source, and development documents are not copied into the public site.

## Member journey
1. Share the deployed `/register.html` address with worship-team members.
2. Members create an email/password account and submit their name.
3. The registration flow creates a Firebase Authentication account and a Firestore `users/{uid}` profile with role `member`, status `pending`, and an empty `memberTypes` list.
4. The Music Director reviews the request in the Members area and approves or rejects it.
5. Only active profiles pass the sign-in profile check. Approved members are routed to their member workspace; approved ministry leaders and administrators are routed by their assigned profile role.

## Before the first public deployment
- Create/enable a Firebase Hosting site in project `jwt-tag-jrc` and confirm its assigned `.web.app` URL.
- Enable Email/Password in Firebase Authentication. Enable Google only if the Google sign-in option is intended for use.
- Add the final Hosting domain to Firebase Authentication authorized domains. Also add `appassets.androidplatform.net` for the Android WebView build if that client is used.
- Confirm the live Firestore rules allow only a user to create their own pending member profile and reserve approval/role assignment for the authorised Music Director.
- Deploy the reviewed Firestore rules and indexes only after explicit release approval.
- Verify Firebase App Check is configured with a real supported provider and site key for callable Functions. Do not disable enforcement to make deployment pass.
- Test registration, pending sign-in denial, Music Director approval, approved member sign-in, password reset, sign-out, and mobile browser behaviour with test accounts.

## Deployment safety
This repository configuration does not itself create or deploy a Hosting site. No Hosting deployment, Firestore rules deployment, or merge to `main` is performed by the build step. Obtain separate release approval before publishing.
