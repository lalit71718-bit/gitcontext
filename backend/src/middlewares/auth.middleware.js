import { verifyToken } from "../utils/tokens.js";
import { ApiError } from "../utils/apiError.js";

// Allows the request only with a valid "Authorization: Bearer <token>" header
export function requireAuth(request, response, next) {
  const [scheme, token] = (request.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new ApiError(401, "Authentication required");
  }
  try {
    request.user = { id: verifyToken(token, "access").sub };
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }
  next();
}
