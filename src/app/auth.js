/**
 * Front-end sign-in for the station panel.
 *
 * NOTE: this is a client-side gate only. The credentials ship inside the JavaScript bundle and
 * anyone with the files can read them — it keeps casual visitors out, it is not security.
 * Replace with a server-side login before exposing the app publicly.
 */

const ACCOUNT = Object.freeze({
  email: 'admin@snredatas.com',
  password: 'admin@123',
  name: 'Administrator',
  role: 'Admin',
  organisation: 'SNR EDatas Private Limited',
});

const KEY = 'nk-session';
const TIME_KEY = 'nk-session-at';

/** Fallbacks when sessionStorage is blocked (private mode / disabled storage). */
let memorySession = null;
let memorySignedInAt = null;

/**
 * Check credentials and open a session for this browser tab.
 * @param {string} email
 * @param {string} password
 * @returns {boolean} true when signed in
 */
export function signIn(email, password) {
  const ok = email.trim().toLowerCase() === ACCOUNT.email && password === ACCOUNT.password;
  if (ok) {
    const at = String(Date.now());
    try {
      window.sessionStorage.setItem(KEY, ACCOUNT.email);
      window.sessionStorage.setItem(TIME_KEY, at);
    } catch {
      memorySession = ACCOUNT.email;
      memorySignedInAt = at;
    }
  }
  return ok;
}

/** End the session. */
export function signOut() {
  memorySession = null;
  memorySignedInAt = null;
  try {
    window.sessionStorage.removeItem(KEY);
    window.sessionStorage.removeItem(TIME_KEY);
  } catch {
    // storage unavailable: memory session already cleared
  }
}

/** @returns {boolean} */
export function isSignedIn() {
  try {
    return window.sessionStorage.getItem(KEY) === ACCOUNT.email || memorySession === ACCOUNT.email;
  } catch {
    return memorySession === ACCOUNT.email;
  }
}

/**
 * The signed-in account shown in the profile popover, or null when signed out.
 * @returns {{ name: string, email: string, role: string, organisation: string, signedInAt: Date | null } | null}
 */
export function currentUser() {
  if (!isSignedIn()) return null;
  let at = memorySignedInAt;
  try {
    at = window.sessionStorage.getItem(TIME_KEY) ?? at;
  } catch {
    // use the memory fallback
  }
  return {
    name: ACCOUNT.name,
    email: ACCOUNT.email,
    role: ACCOUNT.role,
    organisation: ACCOUNT.organisation,
    signedInAt: at ? new Date(Number(at)) : null,
  };
}
