import { ApiError } from "../utils/apiError.js";

export function notFound(request) {
  throw new ApiError(404, `Route not found: ${request.method} ${request.path}`);
}

// The single place where errors become responses. Express needs all four arguments.
export function errorHandler(error, request, response, next) {
  let status = 500;
  let message = "Something went wrong";
  let details;

  if (error instanceof ApiError) {
    ({ status, message, details } = error);
  } else if (error.name === "PrismaClientInitializationError") {
    status = 503;
    message = "Database is unavailable";
    console.error(error.message);
  } else if (error.code === "P2002") {
    status = 409;
    message = "That record already exists";
  } else if (error.code === "P2025") {
    status = 404;
    message = "Record not found";
  } else if (error.type === "entity.parse.failed") {
    status = 400;
    message = "Request body is not valid JSON";
  } else if (error.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large";
  }

  // Internal details are logged, never sent to the client
  if (status === 500) console.error(error);

  response.status(status).json({ success: false, message, ...(details && { details }) });
}
