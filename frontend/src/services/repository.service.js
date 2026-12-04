import { api } from "./api.js";

export const listRepositories = () => api("/repositories");
export const importRepository = (fullName) => api("/repositories", { method: "POST", body: { fullName } });
export const getRepository = (id) => api(`/repositories/${id}`);
export const deleteRepository = (id) => api(`/repositories/${id}`, { method: "DELETE" });
export const startIndexing = (id) => api(`/repositories/${id}/index`, { method: "POST" });
export const getAnalysis = (id) => api(`/repositories/${id}/analysis`);
export const getStack = (id) => api(`/repositories/${id}/stack`);
export const explainArea = (id, area, technology) =>
  api(`/repositories/${id}/explain`, { method: "POST", body: { area, technology } });
export const listFiles = (id) => api(`/repositories/${id}/files`);
export const getFile = (id, path, ref) =>
  api(`/repositories/${id}/content?path=${encodeURIComponent(path)}${ref ? `&ref=${ref}` : ""}`);
export const getCommits = (id) => api(`/repositories/${id}/commits`);
export const getPulls = (id) => api(`/repositories/${id}/pulls`);
