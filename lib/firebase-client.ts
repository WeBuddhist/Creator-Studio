import { getApps, initializeApp } from "firebase/app"
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  getAuth,
  initializeAuth,
  inMemoryPersistence,
  OAuthProvider,
  type Auth,
  type AuthProvider,
} from "firebase/auth"

/* Firebase in the browser, used by the sign-in page and nothing else. Its
   one job is to open Google or Apple and come back with an ID token, which
   the page hands to the server for a session cookie (lib/session.ts).

   The four values are the web app's public configuration. They identify
   the Firebase project; they are not secrets and are meant to be in the
   page. */

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export function isFirebaseConfigured() {
  return !!(config.apiKey && config.authDomain && config.projectId && config.appId)
}

let auth: Auth | undefined

/** Firebase Auth, made on first use. Nothing is awaited here, so a click
    handler can call this and open the sign-in window in the same breath;
    a browser blocks a window that opens any later than that. */
export function getClientAuth(): Auth {
  if (auth) return auth
  const app = getApps()[0] ?? initializeApp(config)
  try {
    // Kept in memory only: the session lives in the server's cookie, so
    // the browser should hold nothing that outlasts this page.
    auth = initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver })
  } catch {
    // Already made for this app (a hot reload in development).
    auth = getAuth(app)
  }
  return auth
}

export type ProviderId = "google" | "apple"

export function provider(id: ProviderId): AuthProvider {
  if (id === "google") {
    const google = new GoogleAuthProvider()
    // Always offer the choice of account, even with one signed in.
    google.setCustomParameters({ prompt: "select_account" })
    return google
  }
  const apple = new OAuthProvider("apple.com")
  apple.addScope("email")
  apple.addScope("name")
  return apple
}
