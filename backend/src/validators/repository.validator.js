import { z } from "zod";

export const idParamSchema = z.object({ id: z.string().uuid() });

// "owner/name" only, so the value cannot point at another GitHub API path
export const importSchema = z.object({
  fullName: z
    .string()
    .regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, "Use the format owner/name")
    .refine((value) => !["..", "."].includes(value.split("/")[1]), "Invalid repository name"),
});

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
});

export const fileQuerySchema = z.object({
  path: z
    .string()
    .min(1)
    .max(1000)
    .refine((value) => value.split("/").every((part) => part && part !== "." && part !== ".."), "Invalid file path"),
  ref: z.string().regex(/^[a-f0-9]{40}$/i).optional(), // a commit, to read the indexed version
});

export const explainSchema = z.object({
  area: z.enum(["frontend", "backend", "database", "ai", "devops", "testing"]),
  technology: z.string().max(100).default(""),
});

export const commitParamSchema = idParamSchema.extend({ sha: z.string().regex(/^[a-f0-9]{7,40}$/i) });
export const pullParamSchema = idParamSchema.extend({ number: z.coerce.number().int().positive() });

export const connectGithubSchema = z.object({
  code: z.string().min(1).max(200),
  state: z.string().min(1).max(1000),
});
