// The map of the app: which page is shown for which address
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AuthLayout from "./layouts/AuthLayout.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import Analysis from "./pages/Analysis.jsx";
import Chat from "./pages/Chat.jsx";
import CodeMap from "./pages/CodeMap.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Home from "./pages/Home.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import OAuthCallback from "./pages/OAuthCallback.jsx";
import Profile from "./pages/Profile.jsx";
import Repository from "./pages/Repository.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/welcome" element={<Landing />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/github/callback" element={<OAuthCallback />} />
        <Route path="/auth/google/callback" element={<OAuthCallback />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/repositories" element={<Dashboard />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/map" element={<CodeMap />} />
          <Route path="/repositories/:id" element={<Repository />} />
          <Route path="/chat" element={<Navigate to="/" replace />} />
          <Route path="/chat/:conversationId" element={<Chat />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
