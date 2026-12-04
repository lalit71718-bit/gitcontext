import { useState } from "react";
import { Outlet } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import Sidebar from "../components/Sidebar.jsx";
import { WorkspaceProvider } from "../context/WorkspaceContext.jsx";

const isSmallScreen = () => window.matchMedia("(max-width: 760px)").matches;

// Frame for pages seen after logging in: sidebar on the left, page on the right
export default function DashboardLayout() {
  const [open, setOpen] = useState(() => !isSmallScreen());

  return (
    <WorkspaceProvider>
      <div className={`shell ${open ? "" : "closed"}`}>
        {open && <Sidebar onToggle={() => setOpen(false)} onNavigate={() => isSmallScreen() && setOpen(false)} />}
        <div className="content">
          {!open && <button className="ghost opener" onClick={() => setOpen(true)} aria-label="Open sidebar"><Icon name="panel" /></button>}
          <main className="page"><Outlet /></main>
        </div>
      </div>
    </WorkspaceProvider>
  );
}
