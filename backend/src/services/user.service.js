import { db } from "../config/db.js";
import { ApiError } from "../utils/apiError.js";
import { publicUser } from "./auth.service.js";

async function findUser(id) {
  const user = await db.user.findUnique({ where: { id }, include: { github: true } });
  if (!user) throw new ApiError(404, "User not found");
  return user;
}

export async function getProfile(id) {
  const user = await findUser(id);
  return { ...publicUser(user), githubUsername: user.github?.username ?? null, googleLinked: Boolean(user.googleId) };
}

export async function updateProfile(id, data) {
  return publicUser(await db.user.update({ where: { id }, data }));
}

