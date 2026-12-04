import { db } from "../config/db.js";
import { ApiError } from "../utils/apiError.js";
import { askQuestion } from "./ai.service.js";
import { getRepository } from "./repository.service.js";

async function findConversation(userId, id) {
  const conversation = await db.conversation.findFirst({ where: { id, userId } });
  if (!conversation) throw new ApiError(404, "Conversation not found");
  return conversation;
}

export async function createConversation(userId, { repositoryId, title }) {
  await getRepository(userId, repositoryId);
  return db.conversation.create({ data: { userId, repositoryId, title } });
}

export function listConversations(userId) {
  return db.conversation.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } });
}

export async function getConversation(userId, id) {
  const conversation = await findConversation(userId, id);
  const messages = await db.message.findMany({ where: { conversationId: id }, orderBy: { createdAt: "asc" } });
  return { ...conversation, messages };
}

export async function sendMessage(userId, id, content) {
  const conversation = await findConversation(userId, id);
  const repository = await getRepository(userId, conversation.repositoryId);
  if (!repository.lastIndexedAt) throw new ApiError(409, "Index the repository before asking questions");

  const askedAt = new Date();
  // Nothing is saved if the AI call fails, so the history has no unanswered questions
  const result = await askQuestion(repository.id, content);
  const answeredAt = new Date(Math.max(Date.now(), askedAt.getTime() + 1));

  const [question, answer] = await db.$transaction([
    db.message.create({ data: { conversationId: id, role: "USER", content, createdAt: askedAt } }),
    db.message.create({
      data: { conversationId: id, role: "ASSISTANT", content: result.answer, sources: result.sources, createdAt: answeredAt },
    }),
    db.conversation.update({ where: { id }, data: { updatedAt: answeredAt } }),
  ]);
  return { question, answer };
}

export async function deleteConversation(userId, id) {
  await findConversation(userId, id);
  await db.conversation.delete({ where: { id } });
}
