// JWT Firebase client configuration
// Firebase web API keys identify the project; protect data with Authentication
// and Firestore Security Rules. Never place service-account credentials here.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBGQzYuRC3qzVctXuAOc4T4QS0TJHYWmgM",
  authDomain: "jwt-tag-jrc.firebaseapp.com",
  projectId: "jwt-tag-jrc",
  storageBucket: "jwt-tag-jrc.firebasestorage.app",
  messagingSenderId: "436838229049",
  appId: "1:436838229049:web:e2a08e22a061b978dd19e8"
};

export const app = initializeApp(firebaseConfig);

// Firebase App Check: reCAPTCHA Enterprise site key for JWT Hosting domains.
export const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider("6Lf-8U4uAAAAABhm6lGPBH4gjJCk9GA3VdorKTUk"),
  isTokenAutoRefreshEnabled: true
});

// The same saved sign in as before, without the pop up helper. JWT signs in on the page itself, and on phones
// that helper loaded a Google frame on every page and held the page back until it arrived.
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
export const googleProvider = new GoogleAuthProvider();

// Offline persistence for Firestore data on supported browsers.
// If another tab already owns persistence, the SDK may fall back to memory cache.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});
