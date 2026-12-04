import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import { startLogin } from "../services/auth.service.js";

export default function Login() {
  const { user } = useAuth();
  const location = useLocation();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Once logged in, go back to the page the user wanted
  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  async function signIn(provider) {
    setBusy(true);
    setError("");
    try {
      await startLogin(provider, location.state?.from);
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  return (
    <div className="card stack">
      <h2>Log in</h2>
      <button disabled={busy} onClick={() => signIn("github")}>Continue with GitHub</button>
      <button className="secondary" disabled={busy} onClick={() => signIn("google")}>Continue with Google</button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
