import { db } from "../config/db.js";
import { ApiError } from "../utils/apiError.js";
import { signToken } from "../utils/tokens.js";
import { randomToken, sha256 } from "../utils/crypto.js";

const REFRESH_DAYS = 7;

export const publicUser = ({ id, name, email, createdAt }) => ({ id, name, email, createdAt });

export async function createSession(user) {
  const refreshToken = randomToken();
  // Only the hash is stored, so a leaked database does not leak usable tokens
  await db.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000),
    },
  });
  return { user: publicUser(user), accessToken: signToken(user.id, "access", "15m"), refreshToken };
}

// Each refresh token works once. Reusing one suggests theft, so all sessions end.
export async function refresh(refreshToken) {
  const record = await db.refreshToken.findUnique({
    where: { tokenHash: sha256(refreshToken) },
    include: { user: true },
  });
  if (!record || record.expiresAt < new Date()) throw new ApiError(401, "Invalid refresh token");

  const { count } = await db.refreshToken.updateMany({
    where: { id: record.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) {
    await revokeAll(record.userId);
    throw new ApiError(401, "Invalid refresh token");
  }
  return createSession(record.user);
}

export async function logout(refreshToken) {
  await db.refreshToken.updateMany({
    where: { tokenHash: sha256(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export function revokeAll(userId) {
  return db.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}
