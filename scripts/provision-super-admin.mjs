/**
 * One-time, owner-run bootstrap for the first JWT Super Admin.
 *
 * Uses Firebase Admin SDK application-default credentials. Never run this in
 * a browser and never commit service-account credentials to the repository.
 *
 * Required environment:
 *   JWT_SUPER_ADMIN_UID  Firebase Authentication UID of the intended account
 *   JWT_SUPER_ADMIN_EMAIL Expected email; checked against Firebase Auth
 *
 * Authenticate locally first with Google Application Default Credentials,
 * or set GOOGLE_APPLICATION_CREDENTIALS to a securely stored service-account
 * key file. The operator must have Firebase Authentication and Firestore
 * administrative permissions on project jwt-tag-jrc.
 */
import { initializeApp, applicationDefault, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const projectId = "jwt-tag-jrc";
const uid = process.env.JWT_SUPER_ADMIN_UID?.trim();
const expectedEmail = process.env.JWT_SUPER_ADMIN_EMAIL?.trim().toLowerCase();

if (!uid || !expectedEmail) {
  console.error("Set JWT_SUPER_ADMIN_UID and JWT_SUPER_ADMIN_EMAIL before running.");
  process.exit(1);
}
if (getApps().length === 0) {
  initializeApp({ credential: applicationDefault(), projectId });
}

const auth = getAuth();
const db = getFirestore();
const authUser = await auth.getUser(uid);

if (!authUser.email || authUser.email.toLowerCase() !== expectedEmail) {
  throw new Error("UID/email mismatch. No changes were made.");
}
if (authUser.disabled) {
  throw new Error("The Firebase Authentication account is disabled. No changes were made.");
}
if (!authUser.emailVerified) {
  throw new Error("Verify the account email before Super Admin provisioning. No changes were made.");
}

const profileRef = db.collection("users").doc(uid);
const superAdminsQuery = db.collection("users").where("role", "==", "super_admin");

await db.runTransaction(async (tx) => {
  const [profileSnap, superAdminsSnap] = await Promise.all([
    tx.get(profileRef),
    tx.get(superAdminsQuery)
  ]);

  if (!profileSnap.exists) {
    throw new Error("No JWT Firestore profile exists for this UID. Register/sign in to JWT first.");
  }
  const profile = profileSnap.data();
  if (profile.status !== "active") {
    throw new Error("JWT profile is not active. No changes were made.");
  }
  if ((profile.email || "").toLowerCase() !== expectedEmail) {
    throw new Error("JWT profile email does not match the expected email. No changes were made.");
  }
  if (!superAdminsSnap.empty) {
    throw new Error("A Super Admin already exists. Bootstrap is first-account-only and has been blocked.");
  }

  tx.update(profileRef, {
    role: "super_admin",
    roleUpdatedAt: FieldValue.serverTimestamp(),
    roleUpdatedBy: "INITIAL_OWNER_PROVISIONING"
  });

  const auditRef = db.collection("auditLogs").doc();
  tx.create(auditRef, {
    actorUid: "INITIAL_OWNER_PROVISIONING",
    action: "SUPER_ADMIN_BOOTSTRAPPED",
    target: uid,
    details: {
      email: expectedEmail,
      method: "owner-run-admin-sdk-bootstrap",
      note: "First Super Admin provisioned; one-time bootstrap."
    },
    createdAt: FieldValue.serverTimestamp()
  });
});

console.log("SUCCESS: the verified JWT account has been provisioned as Super Admin.");
console.log("UID:", uid);
console.log("Email:", expectedEmail);
console.log("Next: sign out of JWT and sign back in, then open super-admin.html.");
