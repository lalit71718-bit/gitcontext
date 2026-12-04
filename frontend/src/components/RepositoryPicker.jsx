// Repository list and re-index button, shared by the feature pages
export default function RepositoryPicker({ analysis }) {
  const { ready, repository, repositories, busy, choose } = analysis;
  return (
    <>
      <select value={repository.id} onChange={(e) => choose(e.target.value)} aria-label="Repository">
        {ready.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}
      </select>
      <button onClick={() => repositories.index(repository.id)} disabled={busy}>{busy ? "Indexing…" : "Re-index"}</button>
    </>
  );
}
