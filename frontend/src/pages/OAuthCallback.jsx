import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import { getPendingLogin } from "../services/auth.service.js";
import { connect } from "../services/github.service.js";

// GitHub and Google send the user back here with a one-time "code"
export default function OAuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading, finishLogin, reloadUser } = useAuth();
  const [error, setError] = useState("");
  const started = useRef(false); // development mode runs effects twice, but the code works once

  useEffect(() => {
    if (loading || started.current) return;
    started.current = true;
    const code = params.get("code");
    const state = params.get("state");
    const pending = state && getPendingLogin(state);

    async function finish() {
      if (!code || !state) throw new Error("The login was not completed");
      if (pending) {
        await finishLogin(pending, code);
        return pending.from || "/";
      }
      if (!user) throw new Error("Please start the login again");
      // A logged-in user (for example via Google) is connecting GitHub
      await connect(code, state);
      await reloadUser();
      return "/profile";
    }

    finish()
      .then((target) => navigate(target, { replace: true }))
      .catch((problem) => setError(problem.message));
  }, [loading]);

  if (!error) return <p>Signing you in…</p>;
  return <p className="error">{error}. <Link to="/">Back</Link></p>;
}
