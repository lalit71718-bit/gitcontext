// Login with GitHub or Google
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";
import { encrypt, randomToken, sha256 } from "../utils/crypto.js";
import { signToken, verifyToken } from "../utils/tokens.js";
import { findOrCreateGithubUser, findOrCreateGoogleUser } from "./account.service.js";
import { createSession } from "./auth.service.js";
import { exchangeGithubCode, getGithubIdentity, getGithubUrl } from "./github.service.js";
import { getGoogleProfile, getGoogleUrl } from "./google.service.js";

const URL_BUILDERS = { github: getGithubUrl, google: getGoogleUrl };

// The browser keeps "verifier" and "state" holds only its hash. A login link made by
// someone else therefore cannot be finished in your browser.
export function startLogin(provider) {
  const verifier = randomToken();
  const state = signToken(sha256(verifier), `login-${provider}`, "10m");
  return { url: URL_BUILDERS[provider](state), state, verifier };
}

function checkState(provider, state, verifier) {
  let hash;
  try {
    hash = verifyToken(state, `login-${provider}`).sub;
  } catch {
    throw new ApiError(400, "Login expired, please try again");
  }
  if (hash !== sha256(verifier)) throw new ApiError(403, "This login was started in another browser");
}

export async function finishLogin(provider, { code, state, verifier }) {
  checkState(provider, state, verifier);

  if (provider === "google") {
    return createSession(await findOrCreateGoogleUser(await getGoogleProfile(code)));
  }
  const token = await exchangeGithubCode(code);
  const { identity, username } = await getGithubIdentity(token);
  const githubData = { username, encryptedToken: encrypt(token, env.encryptionKey) };
  // Logging in with GitHub also connects repositories, so there is no second step
  return createSession(await findOrCreateGithubUser(identity, githubData));
}
