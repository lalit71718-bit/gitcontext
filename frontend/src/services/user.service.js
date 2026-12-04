import { api } from "./api.js";

export const getProfile = () => api("/users/me");
export const updateProfile = (name) => api("/users/me", { method: "PATCH", body: { name } });
