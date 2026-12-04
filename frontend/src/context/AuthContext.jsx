import { createContext, useEffect, useState } from "react";
import { refreshSession, setSignedOutHandler } from "../services/api.js";
import * as authService from "../services/auth.service.js";
import { getProfile } from "../services/user.service.js";

export const AuthContext = createContext(null);

// Holds "who is logged in" and shares it with the whole app
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reloadUser = async () => setUser(await getProfile());

  // When the page opens, try to restore the previous login
  useEffect(() => {
    setSignedOutHandler(() => setUser(null));
    refreshSession()
      .then((restored) => restored && reloadUser())
      .catch((problem) => setError(problem.message))
      .finally(() => setLoading(false));
  }, []);

  async function finishLogin(pending, code) {
    await authService.finishLogin(pending, code);
    await reloadUser();
  }

  async function logout() {
    await authService.logout();
    setUser(null);
  }

  const value = { user, loading, error, finishLogin, logout, reloadUser };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
