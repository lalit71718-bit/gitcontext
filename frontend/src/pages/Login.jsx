import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import { startLogin } from "../services/auth.service.js";

const ICONS = {
  github: (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  ),
  google: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.600l6.8-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.200C12.400 13.700 17.700 9.500 24 9.500Z" />
      <path fill="#4285F4" d="M47 24.5c0-1.600-.100-3.100-.400-4.500H24v9h12.9c-.600 3-2.300 5.500-4.800 7.200l7.700 6C44.300 38 47 31.900 47 24.500Z" />
      <path fill="#FBBC05" d="M10.5 28.600a14.500 14.500 0 0 1 0-9.200l-7.900-6.200a24 24 0 0 0 0 21.600l7.900-6.200Z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.100 15.900-5.800l-7.7-6c-2.2 1.500-4.9 2.300-8.2 2.3-6.3 0-11.600-4.200-13.500-9.900l-7.9 6.200C6.5 42.600 14.600 48 24 48Z" />
    </svg>
  ),
};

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
    <div className="stack">
      <h2>Welcome 👋</h2>
      <p className="auth-hint">Log in to start exploring your repositories</p>
      <button className="provider github" disabled={busy} onClick={() => signIn("github")}>{ICONS.github}Continue with GitHub</button>
      <button className="provider google" disabled={busy} onClick={() => signIn("google")}>{ICONS.google}Continue with Google</button>
      {busy && <p className="auth-hint" role="status">Connecting… this can take a minute if the server was asleep.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="auth-points">
        <li>Answers that cite your files and lines</li>
        <li>An interactive map of your code</li>
        <li>We never see your GitHub or Google password</li>
      </ul>
    </div>
  );
}
