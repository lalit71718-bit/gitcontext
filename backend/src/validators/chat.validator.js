import { z } from "zod";

export const createConversationSchema = z.object({
  repositoryId: z.string().uuid(),
  title: z.string().trim().min(1).max(120).default("New conversation"),
});
export const messageSchema = z.object({ content: z.string().trim().min(1).max(4000) });
