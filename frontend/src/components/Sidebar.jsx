import { useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { useWorkspace } from "../context/WorkspaceContext.jsx";
import { useAuth } from "../hooks/useAuth.js";
import Icon from "./Icon.jsx";
import ThemePicker from "./ThemePicker.jsx";

const SHOWN = 5;

// Platform features. Those without an address are not built yet.
const FEATURES = [
  { name: "Code Analysis", icon: "analysis", to: "/analysis" },
  { name: "Code Map", icon: "map", to: "/map" },
  { name: "Dependencies", icon: "calls" },
  { name: "Health & Security", icon: "shield" },
  { name: "Workflows", icon: "flow" },
  { name: "AI Impact", icon: "spark" },
  { name: "Simplify & Export", icon: "export" },
];

export default function Sidebar({ onToggle, onNavigate }) {
  const { user, logout } = useAuth();
  const { repositories, conversations, chatError, removeConversation } = useWorkspace();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState(null); // null means the search box is closed
  const [showAll, setShowAll] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [problem, setProblem] = useState("");

  const matches = (text) => !search || text.toLowerCase().includes(search.toLowerCase());
  const found = repositories.repositories.filter((repository) => matches(repository.fullName));
  const visible = showAll || search ? found : found.slice(0, SHOWN);
  const chats = conversations.filter((item) => matches(item.title));

  async function remove(id) {
    if (!window.confirm("Delete this conversation?")) return;
    try {
      await removeConversation(id);
      if (id === conversationId) navigate("/");
    } catch (failure) {
      setProblem(failure.message);
    }
  }

  // Closes the sidebar on small screens after a link is chosen
  const followed = (event) => event.target.closest("a") && onNavigate();

  return (
    <aside className="sidebar" onClick={followed}>
      <div className="sidebar-head">
        <Link to="/" className="brand">GitContext</Link>
        <button className="ghost" onClick={() => setSearch(search === null ? "" : null)} aria-label="Search"><Icon name="search" /></button>
        <button className="ghost" onClick={onToggle} aria-label="Close sidebar"><Icon name="panel" /></button>
      </div>
      {search !== null && <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search repositories and chats" />}

      <nav className="menu">
        <NavLink to="/" end className="item"><Icon name="new" />New chat</NavLink>
        <NavLink to="/repositories" end className="item"><Icon name="folder" />Manage repositories</NavLink>
        <NavLink to="/profile" className="item"><Icon name="user" />Profile</NavLink>
      </nav>

      <div className="sidebar-scroll">
        <h3>Features</h3>
        {FEATURES.map((feature) =>
          feature.to ? (
            <NavLink key={feature.name} to={feature.to} className="item"><Icon name={feature.icon} />{feature.name}</NavLink>
          ) : (
            <div key={feature.name} className="item soon" aria-disabled="true">
              <Icon name={feature.icon} /><span className="cut">{feature.name}</span><small>Soon</small>
            </div>
          )
        )}

        <h3>Repositories</h3>
        {!repositories.loading && found.length === 0 && <p className="muted small">None found.</p>}
        {visible.map((repository) => (
          <NavLink key={repository.id} to={`/repositories/${repository.id}`} className="item" title={repository.fullName}>
            <Icon name="folder" /><span className="cut">{repository.fullName.split("/").pop()}</span>
          </NavLink>
        ))}
        {!search && found.length > SHOWN && (
          <button className="item" onClick={() => setShowAll(!showAll)}>{showAll ? "Show less" : "Show more"}</button>
        )}

        <h3>Recents</h3>
        {(chatError || problem) && <p className="error small">{chatError || problem}</p>}
        {chats.length === 0 && <p className="muted small">No chats yet.</p>}
        {chats.map((item) => (
          <div className="recent" key={item.id}>
            <NavLink to={`/chat/${item.id}`} className="item" title={item.title}><span className="cut">{item.title}</span></NavLink>
            <button className="ghost delete" onClick={() => remove(item.id)} aria-label="Delete conversation">✕</button>
          </div>
        ))}
      </div>

      <div className="sidebar-foot">
        {showColors && <ThemePicker />}
        <button className="item" onClick={() => setShowColors(!showColors)} aria-expanded={showColors}><Icon name="color" />Background color</button>
        <div className="account">
          <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          <span className="cut">{user.name}</span>
          <button className="secondary" onClick={logout}>Log out</button>
        </div>
      </div>
    </aside>
  );
}
