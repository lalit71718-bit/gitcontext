import { useState } from "react";
import ThemePicker from "../components/ThemePicker.jsx";
import { useAuth } from "../hooks/useAuth.js";
import * as githubService from "../services/github.service.js";
import * as userService from "../services/user.service.js";

export default function Profile() {
  const { user, reloadUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [notice, setNotice] = useState({ text: "", failed: false });

  // Runs an action and shows what happened
  async function run(action, success) {
    try {
      await action();
      setNotice({ text: success, failed: false });
    } catch (problem) {
      setNotice({ text: problem.message, failed: true });
    }
  }

  const saveName = (event) => {
    event.preventDefault();
    run(async () => { await userService.updateProfile(name); await reloadUser(); }, "Name saved");
  };

  const connectGithub = () =>
    run(async () => { window.location.assign((await githubService.getAuthUrl()).url); }, "Opening GitHub…");

  const disconnectGithub = () =>
    run(async () => { await githubService.disconnect(); await reloadUser(); }, "GitHub disconnected");

  return (
    <div className="stack narrow">
      <h2>Profile</h2>
      {notice.text && <p className={notice.failed ? "error" : "success"}>{notice.text}</p>}

      <section className="card stack">
        <strong>GitHub</strong>
        {user.githubUsername ? (
          <>
            <p>Connected as {user.githubUsername}</p>
            <button className="danger" onClick={disconnectGithub}>Disconnect</button>
          </>
        ) : (
          <button onClick={connectGithub}>Connect GitHub</button>
        )}
      </section>

      <form className="card stack" onSubmit={saveName}>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></label>
        <p className="muted">{user.email}</p>
        <button>Save name</button>
      </form>

      <section className="card"><ThemePicker /></section>
    </div>
  );
}
