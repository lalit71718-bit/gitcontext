import { env } from "../config/env.js";
import { assertGoogleConfigured, googleConfig } from "../config/google.js";
import { ApiError } from "../utils/apiError.js";

export function getGoogleUrl(state) {
  assertGoogleConfigured();
  const url = new URL(googleConfig.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: env.google.callbackUrl,
    response_type: "code",
    scope: googleConfig.scope,
    state,
    prompt: "select_account",
  });
  return url.toString();
}

// Swaps the one-time code for the user's Google profile
export async function getGoogleProfile(code) {
  assertGoogleConfigured();
  const tokenResponse = await fetch(googleConfig.tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      client_id: env.google.clientId,
      client_secret: env.google.clientSecret,
      code,
      redirect_uri: env.google.callbackUrl,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const tokens = await tokenResponse.json();
  if (!tokens.access_token) throw new ApiError(400, "Google authorization failed");

  const profileResponse = await fetch(googleConfig.profileUrl, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!profileResponse.ok) throw new ApiError(502, "Could not read the Google profile");
  const profile = await profileResponse.json();
  if (!profile.email || profile.email_verified !== true) {
    throw new ApiError(400, "Your Google email address is not verified");
  }
  return { id: profile.sub, email: profile.email.toLowerCase(), name: profile.name || profile.email };
}
