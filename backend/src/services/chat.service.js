import { db } from "../config/db.js";
import { ApiError } from "../utils/apiError.js";
import { getActivity, wantsActivity } from "./activity.service.js";
import { askQuestion, reviewCode } from "./ai.service.js";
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

const HISTORY_MESSAGES = 6; // three earlier questions and their answers

async function findIndexedRepository(userId, conversationId) {
  const conversation = await findConversation(userId, conversationId);
  const repository = await getRepository(userId, conversation.repositoryId);
  if (!repository.lastIndexedAt) throw new ApiError(409, "Index the repository before asking questions");
  return repository;
}

async function recentHistory(conversationId) {
  const latest = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: HISTORY_MESSAGES,
  });
  return latest.reverse().map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
}

// Saves a question and its answer together
async function saveExchange(conversationId, content, askedAt, result) {
  const answeredAt = new Date(Math.max(Date.now(), askedAt.getTime() + 1));
  const [question, answer] = await db.$transaction([
    db.message.create({ data: { conversationId, role: "USER", content, createdAt: askedAt } }),
    db.message.create({
      data: { conversationId, role: "ASSISTANT", content: result.answer, sources: result.sources, createdAt: answeredAt },
    }),
    db.conversation.update({ where: { id: conversationId }, data: { updatedAt: answeredAt } }),
  ]);
  return { question, answer };
}

export async function sendMessage(userId, id, content) {
  const repository = await findIndexedRepository(userId, id);
  const askedAt = new Date();
  const history = await recentHistory(id);
  const activity = wantsActivity(content) ? await getActivity(userId, repository.id) : "";
  // Nothing is saved if the AI call fails, so the history has no unanswered questions
  const result = await askQuestion(repository.id, content, { history, activity });
  return saveExchange(id, content, askedAt, result);
}

export async function reviewConversation(userId, id) {
  const repository = await findIndexedRepository(userId, id);
  const askedAt = new Date();
  const { report } = await reviewCode(repository.id);
  return saveExchange(id, "Review the code for bugs", askedAt, { answer: report, sources: [] });
}

export async function deleteConversation(userId, id) {
  await findConversation(userId, id);
  await db.conversation.delete({ where: { id } });
}
