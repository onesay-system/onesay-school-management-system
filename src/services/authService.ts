import {
  createUserWithEmailAndPassword,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
  type UserCredential,
  type Unsubscribe,
} from "firebase/auth";

import { auth } from "../config/firebase";

const ONESAY_API_URL =
  import.meta.env.VITE_ONESAY_DRIVE_API_URL || "http://localhost:8080";

/**
 * Admin Induk tetap memakai Firebase Email/Password.
 * Administrator modul memakai username yang diverifikasi backend,
 * kemudian menerima Firebase Custom Token.
 */
export async function loginUser(
  identifier: string,
  password: string,
  role: string
): Promise<UserCredential> {
  if (role === "admin_induk") {
    return signInWithEmailAndPassword(auth, identifier.trim(), password);
  }

  const response = await fetch(`${ONESAY_API_URL}/auth/username-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: identifier.trim(),
      password,
      portalRole: role,
    }),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || !result.customToken) {
    const error = new Error(
      result.message || "Username atau password tidak sesuai."
    ) as Error & { code?: string };
    error.code = result.code || "auth/invalid-credential";
    throw error;
  }

  return signInWithCustomToken(auth, result.customToken);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function createUserAccount(
  email: string,
  password: string
): Promise<UserCredential> {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function observeAuthState(
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}
