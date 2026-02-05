import { getToken, clearToken } from "./auth";

export async function apiFetch(url, options = {}) {
  const token = getToken();

  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const resp = await fetch(url, { ...options, headers });

  // If backend says "not authenticated", force login
  if (resp.status === 401) {
    clearToken();
    window.location.href = "/login";
  }

  return resp;
}