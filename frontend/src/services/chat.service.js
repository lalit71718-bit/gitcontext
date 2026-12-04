import { api } from "./api.js";

export const listConversations = () => api("/conversations");
export const createConversation = (repositoryId, title) =>
  api("/conversations", { method: "POST", body: { repositoryId, title } });
export const getConversation = (id) => api(`/conversations/${id}`);
export const sendMessage = (id, content) => api(`/conversations/${id}/messages`, { method: "POST", body: { content } });
export const reviewCode = (id) => api(`/conversations/${id}/review`, { method: "POST" });
export const deleteConversation = (id) => api(`/conversations/${id}`, { method: "DELETE" });
