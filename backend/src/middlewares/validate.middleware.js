import { ApiError } from "../utils/apiError.js";

// Checks request.body, request.query or request.params against a Zod schema.
// Clean data is placed on request.valid (request.query is read-only in Express 5).
export const validate = (schema, source = "body") => (request, response, next) => {
  const result = schema.safeParse(request[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    throw new ApiError(400, "Validation failed", details);
  }
  request.valid = { ...request.valid, [source]: result.data };
  next();
};
