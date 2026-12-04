import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";

// Frame for pages seen after logging in
export default function DashboardLayout() {
  return (
    <>
      <Navbar />
      <main className="page"><Outlet /></main>
    </>
  );
}
