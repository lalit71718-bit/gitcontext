import { api } from "./api.js";

export const listRepositories = () => api("/repositories");
export const importRepository = (fullName) => api("/repositories", { method: "POST", body: { fullName } });
export const getRepository = (id) => api(`/repositories/${id}`);
export const deleteRepository = (id) => api(`/repositories/${id}`, { method: "DELETE" });
export const startIndexing = (id) => api(`/repositories/${id}/index`, { method: "POST" });
export const listFiles = (id) => api(`/repositories/${id}/files`);
export const getFile = (id, path) => api(`/repositories/${id}/content?path=${encodeURIComponent(path)}`);
export const getCommits = (id) => api(`/repositories/${id}/commits`);
export const getPulls = (id) => api(`/repositories/${id}/pulls`);
