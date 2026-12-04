import { api, clearSession, getRefreshToken, saveSession } from "./api.js";

const PENDING = "gitcontext.login";

// Sends the browser to GitHub or Google
export async function startLogin(provider, from) {
  const { url, state, verifier } = await api(`/auth/oauth/${provider}/start`, { method: "POST" });
  sessionStorage.setItem(PENDING, JSON.stringify({ provider, state, verifier, from }));
  window.location.assign(url);
}

// Returns the login this browser tab started, if "state" belongs to it
export function getPendingLogin(state) {
  const pending = JSON.parse(sessionStorage.getItem(PENDING) || "null");
  return pending?.state === state ? pending : null;
}

export async function finishLogin({ provider, state, verifier }, code) {
  sessionStorage.removeItem(PENDING);
  saveSession(await api(`/auth/oauth/${provider}/finish`, { method: "POST", body: { code, state, verifier } }));
}

export async function logout() {
  const refreshToken = getRefreshToken();
  clearSession();
  if (refreshToken) await api("/auth/logout", { method: "POST", body: { refreshToken } }).catch(() => {});
}
