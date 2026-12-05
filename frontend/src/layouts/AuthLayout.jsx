import { Link, Outlet } from "react-router-dom";
import "../auth.css";

// Frame for pages seen before logging in
export default function AuthLayout() {
  return (
    <main className="auth-screen">
      <div className="auth-panel">
        <div className="auth-logo" aria-hidden="true">&lt;/&gt;</div>
        <h1>GitContext</h1>
        <p className="auth-tagline">Ask questions about your code</p>
        <div className="auth-card">
          <Outlet />
        </div>
        <Link className="auth-home" to="/">← Back to home</Link>
      </div>
    </main>
  );
}
