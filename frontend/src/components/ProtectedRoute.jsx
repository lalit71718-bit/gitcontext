import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import Landing from "../pages/Landing.jsx";

// Only logged-in users get through. The backend checks again on every request.
export default function ProtectedRoute() {
  const { user, loading, error } = useAuth();
  const location = useLocation();

  if (loading) return <p className="center">Loading…</p>;
  // Visitors see the landing page at the main address, even while the server is unreachable
  if (!user && location.pathname === "/") return <Landing />;
  if (!user && error) return <p className="center error">{error}</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}
