import { Outlet } from "react-router-dom";

// Frame for pages seen before logging in
export default function AuthLayout() {
  return (
    <main className="auth">
      <h1>GitContext</h1>
      <p className="muted">Ask questions about your code</p>
      <Outlet />
    </main>
  );
}
