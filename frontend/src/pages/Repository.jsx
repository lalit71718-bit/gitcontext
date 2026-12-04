import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import * as service from "../services/repository.service.js";

const TABS = ["files", "commits", "pulls"];
const LOADERS = { files: service.listFiles, commits: service.getCommits, pulls: service.getPulls };

export default function Repository() {
  const { id } = useParams();
  const [repository, setRepository] = useState(null);
  const [tab, setTab] = useState("files");
  const [data, setData] = useState({ tab: null, items: [] });
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    service.getRepository(id).then(setRepository).catch((problem) => setError(problem.message));
  }, [id]);

  useEffect(() => {
    let active = true;
    setError("");
    setData({ tab: null, items: [] });
    LOADERS[tab](id)
      .then((items) => active && setData({ tab, items }))
      .catch((problem) => active && setError(problem.message));
    return () => {
      active = false;
    };
  }, [id, tab]);

  const openFile = (path) => service.getFile(id, path).then(setFile).catch((problem) => setError(problem.message));

  return (
    <div className="stack">
      <h2>{repository?.fullName || "Repository"}</h2>
      <div className="row tabs">
        {TABS.map((name) => (
          <button key={name} className={name === tab ? "" : "secondary"} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {!data.tab && !error && <p>Loading…</p>}
      {data.tab && data.items.length === 0 && <p className="muted">Nothing here yet. Files appear after indexing.</p>}

      {data.tab === "files" && data.items.length > 0 && (
        <div className="explorer">
          <ul className="card file-list">
            {data.items.map((item) => (
              <li key={item.path}><button className="link" onClick={() => openFile(item.path)}>{item.path}</button></li>
            ))}
          </ul>
          <div className="card viewer">
            {file ? (
              <>
                <strong>{file.path}</strong>
                <pre><code>{file.content}</code></pre>
              </>
            ) : (
              <p className="muted">Choose a file to read it.</p>
            )}
          </div>
        </div>
      )}

      {data.tab === "commits" && data.items.map((commit) => (
        <div className="card" key={commit.sha}>
          <strong>{commit.message.split("\n")[0]}</strong>
          <p className="muted">{commit.sha.slice(0, 7)} · {commit.author} · {new Date(commit.date).toLocaleDateString()}</p>
        </div>
      ))}

      {data.tab === "pulls" && data.items.map((pull) => (
        <div className="card" key={pull.number}>
          <strong>#{pull.number} {pull.title}</strong>
          <p className="muted">{pull.state} · {pull.author}</p>
        </div>
      ))}
    </div>
  );
}
