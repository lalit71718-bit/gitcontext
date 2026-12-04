import { useEffect, useRef, useState } from "react";
import { getFile } from "../../services/repository.service.js";

// Shows the code of a file. The selected function is highlighted, and clicking a line selects its box.
export default function SourcePanel({ repository, path, range, onLine }) {
  const [file, setFile] = useState({ path: "", content: "", error: "" });
  const first = useRef(null);

  useEffect(() => {
    let active = true;
    // The indexed commit is requested, so line numbers match the map
    getFile(repository.id, path, repository.lastCommitSha)
      .then((data) => active && setFile({ path, content: data.content, error: "" }))
      .catch((problem) => active && setFile({ path, content: "", error: problem.message }));
    return () => {
      active = false;
    };
  }, [repository.id, repository.lastCommitSha, path]);

  const ready = file.path === path;
  useEffect(() => {
    first.current?.scrollIntoView({ block: "nearest" });
  }, [ready, range?.[0], range?.[1]]);

  if (!ready) return <p className="muted">Loading code…</p>;
  if (file.error) return <p className="error">{file.error}</p>;

  return (
    <div className="code-view">
      {file.content.replace(/\n$/, "").split("\n").map((text, i) => {
        const number = i + 1;
        const marked = range && number >= range[0] && number <= range[1];
        return (
          <button
            type="button"
            key={number}
            ref={range && number === range[0] ? first : null}
            className={marked ? "marked" : ""}
            onClick={() => onLine(number)}
          >
            <span>{number}</span>
            <code>{text || " "}</code>
          </button>
        );
      })}
    </div>
  );
}
