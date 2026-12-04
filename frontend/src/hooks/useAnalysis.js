import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useWorkspace } from "../context/WorkspaceContext.jsx";
import { getAnalysis } from "../services/repository.service.js";

// The chosen repository (kept in the address) and its code graph
export function useAnalysis() {
  const { repositories } = useWorkspace();
  const ready = repositories.repositories.filter((repository) => repository.lastIndexedAt);
  const [params, setParams] = useSearchParams();
  const repository = ready.find((item) => item.id === params.get("repo")) || ready[0];
  const [result, setResult] = useState({ key: "", graph: null, error: "" });
  const key = repository ? `${repository.id}:${repository.lastIndexedAt}` : "";

  // Loads again after the repository is re-indexed
  useEffect(() => {
    if (!repository) return undefined;
    let active = true;
    getAnalysis(repository.id)
      .then((graph) => active && setResult({ key, graph, error: "" }))
      .catch((problem) => active && setResult({ key, graph: null, error: problem.message }));
    return () => {
      active = false;
    };
  }, [key]);

  return {
    repositories,
    ready,
    repository,
    key,
    busy: ["QUEUED", "INDEXING"].includes(repository?.status),
    graph: result.key === key ? result.graph : null, // never show another repository's graph
    error: result.key === key ? result.error : "",
    choose: (id) => setParams({ repo: id }),
  };
}
