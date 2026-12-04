import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import RepositoryCard from "../components/RepositoryCard.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { useRepositories } from "../hooks/useRepositories.js";
import { createConversation } from "../services/chat.service.js";
import { listGithubRepositories } from "../services/github.service.js";

export default function Dashboard() {
  const { user } = useAuth();
  const { repositories, loading, error, add, index, remove } = useRepositories();
  const [available, setAvailable] = useState(null); // repositories found on GitHub
  const [page, setPage] = useState(1);
  const [problem, setProblem] = useState("");
  const navigate = useNavigate();

  async function browse(nextPage) {
    setProblem("");
    try {
      setAvailable(await listGithubRepositories(nextPage));
      setPage(nextPage);
    } catch (failure) {
      setProblem(failure.message);
    }
  }

  async function chatAbout(repository) {
    try {
      const conversation = await createConversation(repository.id, repository.fullName);
      navigate(`/chat/${conversation.id}`);
    } catch (failure) {
      setProblem(failure.message);
    }
  }

  const imported = new Set(repositories.map((repository) => repository.fullName));

  return (
    <div className="stack">
      <h2>Your repositories</h2>
      {(error || problem) && <p className="error">{error || problem}</p>}
      {!user.githubUsername && (
        <p className="card"><Link to="/profile">Connect your GitHub account</Link> to import repositories.</p>
      )}
      {loading && <p>Loading…</p>}
      {!loading && repositories.length === 0 && <p className="muted">No repositories imported yet.</p>}
      {repositories.map((repository) => (
        <RepositoryCard
          key={repository.id}
          repository={repository}
          onIndex={() => index(repository.id)}
          onChat={() => chatAbout(repository)}
          onDelete={() => window.confirm(`Remove ${repository.fullName} and its chats from GitContext?`) && remove(repository.id)}
        />
      ))}

      {user.githubUsername && <button onClick={() => browse(1)}>Import from GitHub</button>}
      {available && (
        <section className="card stack">
          {available.length === 0 && <p className="muted">No repositories on this page.</p>}
          {available.map((repo) => (
            <div className="row" key={repo.githubRepoId}>
              <span>{repo.fullName} {repo.isPrivate && <small className="muted">private</small>}</span>
              <span className="spacer" />
              <button disabled={imported.has(repo.fullName)} onClick={() => add(repo.fullName)}>
                {imported.has(repo.fullName) ? "Imported" : "Import"}
              </button>
            </div>
          ))}
          <div className="row">
            <button className="secondary" disabled={page === 1} onClick={() => browse(page - 1)}>Previous</button>
            <button className="secondary" disabled={available.length < 30} onClick={() => browse(page + 1)}>Next</button>
          </div>
        </section>
      )}
    </div>
  );
}
