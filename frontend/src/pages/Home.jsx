import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Composer from "../components/Composer.jsx";
import { useWorkspace } from "../context/WorkspaceContext.jsx";
import { createConversation } from "../services/chat.service.js";

const IDEAS = ["Explain what this project does", "What is the tech stack?", "What changed in the latest commit?"];

// The start screen: choose a repository and ask the first question
export default function Home() {
  const { repositories, reloadConversations } = useWorkspace();
  const ready = repositories.repositories.filter((repository) => repository.lastIndexedAt);
  const [chosen, setChosen] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const repository = ready.find((item) => item.id === chosen) || ready[0];

  // Creates a chat, then the chat page sends the question or starts the review
  async function start(title, state) {
    setBusy(true);
    setError("");
    try {
      const conversation = await createConversation(repository.id, title.slice(0, 120));
      await reloadConversations();
      navigate(`/chat/${conversation.id}`, { state });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <div className="home">
      <h1>Where should we begin?</h1>
      <Composer
        value={text}
        onChange={setText}
        onSubmit={(question) => start(question, { question })}
        disabled={busy || !repository}
        placeholder="Ask about your code"
      >
        {repository && (
          <select value={repository.id} onChange={(e) => setChosen(e.target.value)} aria-label="Repository">
            {ready.map((item) => <option key={item.id} value={item.id}>{item.fullName.split("/").pop()}</option>)}
          </select>
        )}
      </Composer>
      {(error || repositories.error) && <p className="error">{error || repositories.error}</p>}
      {repository ? (
        <div className="ideas">
          {IDEAS.map((idea) => <button key={idea} className="chip" onClick={() => setText(idea)}>{idea}</button>)}
          <button className="chip" disabled={busy} onClick={() => start("Code review", { review: true })}>Review code for bugs</button>
        </div>
      ) : (
        <p className="muted">
          {repositories.loading ? "Loading…" : <><Link to="/repositories">Import and index a repository</Link> to start asking questions.</>}
        </p>
      )}
    </div>
  );
}
