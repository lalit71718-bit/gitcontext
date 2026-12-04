import { env } from "./env.js";
import { ApiError } from "../utils/apiError.js";

export const googleConfig = Object.freeze({
  authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  profileUrl: "https://openidconnect.googleapis.com/v1/userinfo",
  scope: "openid email profile",
});

export function assertGoogleConfigured() {
  if (!env.google.clientId || !env.google.clientSecret) {
    throw new ApiError(503, "Google login is not configured on the server");
  }
}
