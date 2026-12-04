import { z } from "zod";

export const providerSchema = z.object({ provider: z.enum(["github", "google"]) });
export const finishLoginSchema = z.object({
  code: z.string().min(1).max(1000),
  state: z.string().min(1).max(1000),
  verifier: z.string().min(1).max(200),
});
export const refreshSchema = z.object({ refreshToken: z.string().min(1).max(200) });
