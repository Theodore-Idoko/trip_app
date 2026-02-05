// src/auth.js

const KEY = "trip_jwt";

/**
 * Store JWT into sessionStorage.
 * Accepts either:
 * - raw token string: eyJhbGciOi...
 * - JSON-stringified token: "eyJhbGciOi..."
 */
export function setToken(token) {
  if (!token) return;

  let t = String(token).trim();

  // remove surrounding quotes if present
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    t = t.slice(1, -1);
  }

  sessionStorage.setItem(KEY, t);

  // storage event does NOT fire in same tab → custom event for same-tab listeners
  window.dispatchEvent(new Event("trip-token-changed"));
}

export function getToken() {
  const t = sessionStorage.getItem(KEY);
  if (!t) return null;

  const s = t.trim();

  // remove surrounding quotes if stored wrongly
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }

  return s;
}

/**
 * Returns headers containing Bearer token (or empty object if no token)
 * Optionally merge extra headers.
 */
export function authHeader(extra = {}) {
  const token = getToken();
  return token
    ? { ...extra, Authorization: `Bearer ${token}` }
    : { ...extra };
}

export function clearToken() {
  sessionStorage.removeItem(KEY);
  window.dispatchEvent(new Event("trip-token-changed"));
}

export function isLoggedIn() {
  return !!getToken();
}



