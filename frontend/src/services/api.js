// The one place that talks to the backend. Every other service uses this.
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const REFRESH_KEY = "gitcontext.refreshToken";

let accessToken = null; // kept only in memory
let refreshing = null; // the refresh that is running right now
let onSignedOut = () => {};

export function setSignedOutHandler(handler) {
  onSignedOut = handler;
}

export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

export function saveSession(session) {
  accessToken = session.accessToken;
  localStorage.setItem(REFRESH_KEY, session.refreshToken);
}

export function clearSession() {
  accessToken = null;
  localStorage.removeItem(REFRESH_KEY);
}

async function send(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("Cannot reach the server. Is the backend running?"), { status: 0 });
  }
  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (response.ok) return payload?.data;

  const details = payload?.details?.map((item) => `${item.field}: ${item.message}`).join(", ");
  throw Object.assign(new Error(details || payload?.message || "Request failed"), { status: response.status });
}

async function doRefresh() {
  const refreshToken = getRefreshToken(); // read inside the lock, so it is the newest one
  if (!refreshToken) return false;
  try {
    saveSession(await send("/auth/refresh", { method: "POST", body: { refreshToken } }));
    return true;
  } catch (error) {
    if (error.status !== 401) throw error; // a network problem should not sign the user out
    clearSession();
    return false;
  }
}

// A refresh token works only once, so all requests and browser tabs must take turns
export function refreshSession() {
  refreshing ??= (navigator.locks ? navigator.locks.request("gitcontext-refresh", doRefresh) : doRefresh()).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// If the short-lived access token has expired, get a new one and try once more
export async function api(path, options) {
  try {
    return await send(path, options);
  } catch (error) {
    if (error.status !== 401 || path.startsWith("/auth/")) throw error;
    if (await refreshSession()) return send(path, options);
    onSignedOut();
    throw error;
  }
}
