import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AreaPanel from "../components/map/AreaPanel.jsx";
import MapCanvas from "../components/map/MapCanvas.jsx";
import SourcePanel from "../components/map/SourcePanel.jsx";
import RepositoryPicker from "../components/RepositoryPicker.jsx";
import { useAnalysis } from "../hooks/useAnalysis.js";
import { getStack } from "../services/repository.service.js";
import { ancestors, buildView, definitionAt, focusIds, indexGraph, search } from "../utils/map.js";

const TOO_MANY = 150;

// Starts inside folders that only contain one folder, such as "src"
function startScope(index) {
  let scope = null;
  for (let only = index.children.get(scope); only?.length === 1 && index.byId.get(only[0]).type === "folder"; only = index.children.get(scope)) {
    scope = only[0];
  }
  return scope;
}

export default function CodeMap() {
  const analysis = useAnalysis();
  const { repository, repositories, graph, error, key } = analysis;
  const index = useMemo(() => (graph?.built ? indexGraph(graph) : null), [graph]);
  const [place, setPlace] = useState({ key: "", scope: null, selected: null });
  const [showOutside, setShowOutside] = useState(true);
  const [showPackages, setShowPackages] = useState(false);
  const [text, setText] = useState("");
  const [stack, setStack] = useState({ key: "", areas: [], other: [], error: "" });
  const [areaKey, setAreaKey] = useState("");
  const [explained, setExplained] = useState({ key: "", answers: {} });

  useEffect(() => {
    setAreaKey("");
    if (!key) return undefined;
    let active = true;
    getStack(repository.id)
      .then((data) => active && setStack({ key, ...data, error: "" }))
      .catch((problem) => active && setStack({ key, areas: [], other: [], error: problem.message }));
    return () => {
      active = false;
    };
  }, [key]);

  const areas = stack.key === key ? stack.areas : [];
  const area = areas.find((item) => item.key === areaKey);

  useEffect(() => {
    if (index) setPlace({ key, scope: startScope(index), selected: null });
  }, [index]);

  const current = index && place.key === key && (!place.scope || index.byId.has(place.scope)) ? place : null;
  const view = useMemo(
    () => (current ? buildView(index, current.scope, { showOutside, showPackages }) : null),
    [index, current?.scope, showOutside, showPackages]
  );
  const focus = useMemo(() => (view && area ? focusIds(index, view, area.files) : null), [view, area]);

  if (repositories.loading) return <p>Loading…</p>;
  if (!repository) {
    return <p className="muted"><Link to="/repositories">Import and index a repository</Link> to see its map.</p>;
  }

  const selected = current?.selected ? index.byId.get(current.selected) : null;
  const select = (id) => setPlace((old) => ({ ...old, selected: id }));
  const goTo = (scope, chosen = null) => setPlace((old) => ({ ...old, scope, selected: chosen }));
  // Shows an item inside whatever surrounds it
  const reveal = (id) => goTo(index.parent.get(id) ?? null, id);
  const canOpen = (id) => (index.children.get(id)?.length ?? 0) > 0;
  const open = (id) => (canOpen(id) ? goTo(id) : reveal(id));
  const path = selected && selected.type !== "folder" && selected.type !== "package" ? selected.path : null;
  const range = selected?.start_line ? [selected.start_line, selected.end_line] : null;
  const trail = current?.scope ? [...ancestors(index, current.scope)].reverse() : [];
  const answers = explained.key === key ? explained.answers : {};
  const setAnswers = (change) =>
    setExplained((old) => ({ key, answers: change(old.key === key ? old.answers : {}) }));
  const chooseArea = (next) => {
    setAreaKey(next);
    // An area is looked at from the top of the repository
    if (next) goTo(startScope(index));
  };

  return (
    <div className="map-page">
      <div className="row">
        <h2>Code Map</h2>
        <span className="spacer" />
        <RepositoryPicker analysis={analysis} />
      </div>
      {(error || repositories.error) && <p className="error">{error || repositories.error}</p>}
      {!graph && !error && <p>Loading…</p>}
      {graph && !graph.built && <p className="card">This repository has not been analyzed yet. Click <strong>Re-index</strong>.</p>}

      {current && (
        <>
          <div className="areas" role="group" aria-label="Areas of the repository">
            <button className={areaKey ? "" : "on"} onClick={() => chooseArea("")}>All code</button>
            {areas.map((item) => (
              <button
                key={item.key}
                className={areaKey === item.key ? "on" : ""}
                disabled={item.technologies.length === 0}
                title={item.technologies.length ? "" : "Nothing found for this area"}
                onClick={() => chooseArea(item.key)}
              >
                {item.label} <small>{item.technologies.length}</small>
              </button>
            ))}
          </div>
          {stack.key === key && stack.error && <p className="error">Areas could not be loaded: {stack.error}</p>}

          <div className="row">
            <nav className="crumbs" aria-label="Location">
              <button className="link" onClick={() => goTo(null)}>Repository</button>
              {trail.map((id) => (
                <span key={id}> / <button className="link" onClick={() => goTo(id)}>{index.byId.get(id).name}</button></span>
              ))}
            </nav>
            <span className="spacer" />
            <label className="check"><input type="checkbox" checked={showOutside} onChange={(e) => setShowOutside(e.target.checked)} />Outside links</label>
            <label className="check"><input type="checkbox" checked={showPackages} onChange={(e) => setShowPackages(e.target.checked)} />Packages</label>
            <div className="finder">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a file or function" aria-label="Find a file or function" />
              {text.trim() && (
                <ul>
                  {search(index, text).map((node) => (
                    <li key={node.id}>
                      <button className="link" onClick={() => { reveal(node.id); setText(""); }}>{node.name} <small>{node.path}</small></button>
                    </li>
                  ))}
                  {search(index, text).length === 0 && <li className="muted">Nothing found</li>}
                </ul>
              )}
            </div>
          </div>
          {view.nodes.length > TOO_MANY && <p className="muted small">This level has {view.nodes.length} boxes. Open a folder or hide outside links to simplify it.</p>}

          <div className={`map-body ${selected || area ? "with-panel" : ""}`}>
            <div className="canvas">
              <MapCanvas key={`${key}:${current.scope}:${showOutside}:${showPackages}`} view={view} selected={current.selected} focus={focus} panelOpen={Boolean(selected || area)} onSelect={select} onOpen={open} />
            </div>
            {!selected && area && (
              <AreaPanel
                key={area.key}
                repository={repository}
                area={area}
                answers={answers}
                setAnswers={setAnswers}
                onFile={(file) => index.byId.has(`file:${file}`) && reveal(`file:${file}`)}
                onClose={() => setAreaKey("")}
              />
            )}
            {selected && (
              <aside className="card side-panel">
                <div className="row">
                  <strong className="cut">{selected.name}</strong>
                  <span className="spacer" />
                  {canOpen(selected.id) && selected.id !== current.scope && <button onClick={() => goTo(selected.id)}>Open</button>}
                  <button className="secondary" onClick={() => select(null)} aria-label="Close panel">{area ? "Back" : "✕"}</button>
                </div>
                <p className="muted small">{selected.type}{selected.path ? ` · ${selected.path}` : ""}{range ? ` · lines ${range[0]}–${range[1]}` : ""}</p>
                {path ? (
                  <SourcePanel
                    repository={repository}
                    path={path}
                    range={range}
                    onLine={(line) => reveal(definitionAt(index, path, line) ?? `file:${path}`)}
                  />
                ) : (
                  <ul className="plain">
                    {(index.children.get(selected.id) ?? []).map((id) => (
                      <li key={id}><button className="link" onClick={() => reveal(id)}>{index.byId.get(id).name}</button></li>
                    ))}
                    {selected.type === "package" && <li className="muted">An outside package. Its code is not in this repository.</li>}
                  </ul>
                )}
              </aside>
            )}
          </div>
          <p className="muted small">Click a box to see its code. Double-click to look inside. Click a line of code to find its box.</p>
        </>
      )}
    </div>
  );
}
