import { useCallback, useEffect, useState } from "react";
import * as repositoryService from "../services/repository.service.js";

const BUSY = ["QUEUED", "INDEXING"];

// Loads the repository list and keeps it fresh while indexing is running
export function useRepositories() {
  const [repositories, setRepositories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setRepositories(await repositoryService.listRepositories());
      setError("");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const busy = repositories.some((repository) => BUSY.includes(repository.status));
  useEffect(() => {
    if (!busy) return undefined;
    const timer = setInterval(reload, 5000);
    return () => clearInterval(timer);
  }, [busy, reload]);

  // Runs an action such as "index" or "delete", then reloads the list
  async function run(action) {
    setError("");
    try {
      await action();
      await reload();
    } catch (problem) {
      await reload();
      setError(problem.message);
    }
  }

  return {
    repositories,
    loading,
    error,
    add: (fullName) => run(() => repositoryService.importRepository(fullName)),
    index: (id) => run(() => repositoryService.startIndexing(id)),
    remove: (id) => run(() => repositoryService.deleteRepository(id)),
  };
}
