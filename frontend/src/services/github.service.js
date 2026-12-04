import { api } from "./api.js";

export const getAuthUrl = () => api("/github/auth-url");
export const connect = (code, state) => api("/github/connect", { method: "POST", body: { code, state } });
export const disconnect = () => api("/github/connect", { method: "DELETE" });
export const listGithubRepositories = (page = 1) => api(`/github/repositories?page=${page}&perPage=30`);
