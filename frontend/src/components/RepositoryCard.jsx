import { Link } from "react-router-dom";

// Shows one repository. The page above decides what the buttons do.
export default function RepositoryCard({ repository, onIndex, onDelete, onChat, onReview }) {
  const busy = ["QUEUED", "INDEXING"].includes(repository.status);

  return (
    <article className="card">
      <div className="row">
        <Link to={`/repositories/${repository.id}`}><strong>{repository.fullName}</strong></Link>
        <span className={`badge ${repository.status.toLowerCase()}`}>{repository.status}</span>
      </div>
      <p className="muted">{repository.description || "No description"}</p>
      {repository.lastError && <p className="error">{repository.lastError}</p>}
      {busy && (
        <p className="muted small">
          Indexing can take several minutes, especially the first time on free hosting. This page updates by itself.
        </p>
      )}
      <div className="row">
        <button onClick={onIndex} disabled={busy}>{repository.lastIndexedAt ? "Re-index" : "Index"}</button>
        <button onClick={onChat} disabled={!repository.lastIndexedAt}>Ask questions</button>
        <button className="secondary" onClick={onReview} disabled={!repository.lastIndexedAt}>Review code</button>
        <button className="danger" onClick={onDelete} disabled={busy}>Remove</button>
      </div>
    </article>
  );
}
