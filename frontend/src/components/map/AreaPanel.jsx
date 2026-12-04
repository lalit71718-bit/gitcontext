import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { explainArea } from "../../services/repository.service.js";

const FILES_SHOWN = 6;

// The technologies of one area, where they are used, and an AI explanation on request.
// "answers" is kept by the page, so closing the panel does not spend the free AI limit twice.
export default function AreaPanel({ repository, area, answers, setAnswers, onFile, onClose }) {
  const [openLists, setOpenLists] = useState({});

  async function ask(technology) {
    const key = `${area.key}:${technology}`;
    setAnswers((old) => ({ ...old, [key]: { busy: true } }));
    try {
      const { explanation } = await explainArea(repository.id, area.key, technology);
      setAnswers((old) => ({ ...old, [key]: { text: explanation } }));
    } catch (problem) {
      setAnswers((old) => ({ ...old, [key]: { error: problem.message } }));
    }
  }

  function explanation(technology, label) {
    const answer = answers[`${area.key}:${technology}`];
    return (
      <>
        {!answer?.text && (
          <button className="secondary" onClick={() => ask(technology)} disabled={answer?.busy}>
            {answer?.busy ? "Explaining…" : label}
          </button>
        )}
        {answer?.error && <p className="error">{answer.error}</p>}
        {answer?.text && (
          <div className="markdown explanation">
            <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>{answer.text}</ReactMarkdown>
          </div>
        )}
      </>
    );
  }

  return (
    <aside className="card side-panel">
      <div className="row">
        <strong>{area.label}</strong>
        <span className="spacer" />
        <button className="secondary" onClick={onClose} aria-label="Close panel">✕</button>
      </div>
      <div className="area-scroll">
        <p className="muted small">
          {area.technologies.length} technologies found in {area.files.length} files. The map highlights them.
        </p>
        {explanation("", "Explain how this part works")}
        {area.technologies.map((tech) => {
          const all = openLists[tech.name];
          return (
            <section key={tech.name} className="tech">
              <strong>{tech.name}</strong>
              <p className="muted small">{tech.what}</p>
              <ul>
                {(all ? tech.files : tech.files.slice(0, FILES_SHOWN)).map((path) => (
                  <li key={path}><button className="link" onClick={() => onFile(path)}>{path}</button></li>
                ))}
                {tech.files.length > FILES_SHOWN && !all && (
                  <li><button className="link" onClick={() => setOpenLists((old) => ({ ...old, [tech.name]: true }))}>
                    Show {tech.files.length - FILES_SHOWN} more
                  </button></li>
                )}
                {tech.declared_in.map((path) => (
                  <li key={path} className="muted">listed in <button className="link" onClick={() => onFile(path)}>{path}</button></li>
                ))}
              </ul>
              {tech.files.length === 0 && <p className="muted small">Listed as a package, but no file imports it.</p>}
              {explanation(tech.name, "Explain")}
            </section>
          );
        })}
        <p className="muted small">The list comes from your files. Explanations are written by AI, so check them.</p>
      </div>
    </aside>
  );
}
