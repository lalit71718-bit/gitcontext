import rateLimit from "express-rate-limit";

const limiter = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests, please try again later" },
  });

export const apiLimiter = limiter(300);
export const authLimiter = limiter(20); // slows down password guessing
