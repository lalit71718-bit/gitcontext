import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import RepositoryPicker from "../components/RepositoryPicker.jsx";
import { useAnalysis } from "../hooks/useAnalysis.js";
import { summarize } from "../utils/graph.js";

const CARDS = [
  ["files", "Files"],
  ["functions", "Functions"],
  ["classes", "Classes"],
  ["imports", "Import links"],
  ["calls_resolved", "Calls followed"],
  ["packages", "Packages"],
];

// Shows what the analyzer found in one repository
export default function Analysis() {
  const analysis = useAnalysis();
  const { repository, repositories, graph, error } = analysis;
  const [filter, setFilter] = useState("");

  const summary = useMemo(() => (graph?.built ? summarize(graph) : null), [graph]);

  if (repositories.loading) return <p>Loading…</p>;
  if (!repository) {
    return <p className="muted"><Link to="/repositories">Import and index a repository</Link> to analyze it.</p>;
  }

  const shown = summary?.files.filter((file) =>
    [file.path, ...file.definitions.map((d) => d.name)].some((text) => text.toLowerCase().includes(filter.toLowerCase()))
  );

  return (
    <div className="stack analysis">
      <div className="row">
        <h2>Code Analysis</h2>
        <span className="spacer" />
        <RepositoryPicker analysis={analysis} />
      </div>
      <p className="muted">Found by reading the code. No AI is used on this page.</p>
      {(error || repositories.error) && <p className="error">{error || repositories.error}</p>}
      {!graph && !error && <p>Loading…</p>}
      {graph && !graph.built && (
        <p className="card">This repository has not been analyzed yet. Click <strong>Re-index</strong> to analyze it.</p>
      )}

      {summary && (
        <>
          <div className="stats">
            {CARDS.map(([name, text]) => (
              <div className="card stat" key={name}><strong>{graph.stats[name]}</strong><span className="muted">{text}</span></div>
            ))}
          </div>
          <p className="muted small">
            {graph.stats.analyzed} JavaScript and TypeScript files were analyzed. {graph.stats.calls_unresolved} calls could
            not be followed, such as calls into libraries or through variables.
            {graph.stats.partial > 0 && ` ${graph.stats.partial} files were only partly readable.`}
            {graph.stats.failed.length > 0 && ` Not analyzed: ${graph.stats.failed.join(", ")}.`}
          </p>

          {summary.mostUsed.length > 0 && (
            <section className="card">
              <h3>Most used functions and components</h3>
              <ol>
                {summary.mostUsed.map(({ node, count }) => (
                  <li key={node.id}>
                    <strong>{node.name}</strong> <span className="muted">{node.path} · used by {count}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="card">
            <h3>Files</h3>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by file or function name" />
            {shown.length === 0 && <p className="muted">Nothing matches.</p>}
            {shown.map((file) => (
              <details key={file.path}>
                <summary>
                  {file.path} <span className="muted small">{file.lines} lines · {file.definitions.length} functions and classes</span>
                </summary>
                {file.imports.length > 0 && <p className="small">Imports: {file.imports.map((n) => n.path || n.name).join(", ")}</p>}
                <ul>
                  {file.definitions.map((item) => (
                    <li key={item.id}>
                      <strong>{item.name}</strong> <span className="muted small">{item.type}, lines {item.start_line}–{item.end_line}</span>
                      {summary.calls.has(item.id) && <div className="small">Calls: {summary.calls.get(item.id).map(summary.label).join(", ")}</div>}
                      {summary.callers.has(item.id) && <div className="small">Used by: {summary.callers.get(item.id).map(summary.label).join(", ")}</div>}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
