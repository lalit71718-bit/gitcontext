import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// "purpose" stops one kind of token from being accepted as another
export function signToken(userId, purpose, expiresIn) {
  return jwt.sign({ purpose }, env.jwtSecret, { subject: userId, expiresIn, algorithm: "HS256" });
}

export function verifyToken(token, purpose) {
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  if (payload.purpose !== purpose) throw new jwt.JsonWebTokenError("Wrong token purpose");
  return payload;
}
