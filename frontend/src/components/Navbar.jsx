import { NavLink } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar">
      <strong>GitContext</strong>
      <NavLink to="/" end>Repositories</NavLink>
      <NavLink to="/chat">Chat</NavLink>
      <NavLink to="/profile">Profile</NavLink>
      <span className="spacer" />
      <span className="muted">{user.name}</span>
      <button className="secondary" onClick={logout}>Log out</button>
    </nav>
  );
}
