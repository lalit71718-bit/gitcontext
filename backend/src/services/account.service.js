// Decides which GitContext account belongs to a GitHub or Google profile
import { db } from "../config/db.js";
import { ApiError } from "../utils/apiError.js";

// Accounts made with the old email and password form never proved they owned the email.
// The first verified login therefore removes the old password and ends old sessions.
async function claimLegacyAccount(user, { removeGithub }) {
  if (!user.passwordHash) return user;
  await db.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (removeGithub) await db.githubAccount.deleteMany({ where: { userId: user.id } });
  return db.user.update({ where: { id: user.id }, data: { passwordHash: null } });
}

export async function findOrCreateGoogleUser({ id, email, name }) {
  const linked = await db.user.findUnique({ where: { googleId: id } });
  if (linked) return linked.email === email ? claimLegacyAccount(linked, { removeGithub: false }) : linked;

  const sameEmail = await db.user.findUnique({ where: { email } });
  if (!sameEmail) return db.user.create({ data: { name, email, googleId: id } });
  if (sameEmail.googleId) throw new ApiError(409, "This email is linked to a different Google account");

  await claimLegacyAccount(sameEmail, { removeGithub: true });
  return db.user.update({ where: { id: sameEmail.id }, data: { googleId: id } });
}

export async function findOrCreateGithubUser({ id, email, name }, githubData) {
  const link = await db.githubAccount.findUnique({ where: { githubId: id }, include: { user: true } });
  if (link) {
    const user = link.user.email === email ? await claimLegacyAccount(link.user, { removeGithub: false }) : link.user;
    await db.githubAccount.update({ where: { githubId: id }, data: githubData });
    return user;
  }

  let user = await db.user.findUnique({ where: { email }, include: { github: true } });
  if (user) {
    if (user.github && !user.passwordHash) throw new ApiError(409, "This email is linked to a different GitHub account");
    user = await claimLegacyAccount(user, { removeGithub: true });
  } else {
    user = await db.user.create({ data: { name, email } });
  }
  await db.githubAccount.create({ data: { userId: user.id, githubId: id, ...githubData } });
  return user;
}
