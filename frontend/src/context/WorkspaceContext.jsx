import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRepositories } from "../hooks/useRepositories.js";
import * as chatService from "../services/chat.service.js";

const WorkspaceContext = createContext(null);
export const useWorkspace = () => useContext(WorkspaceContext);

// Repositories and chats are shown both in the sidebar and in the pages, so they live here
export function WorkspaceProvider({ children }) {
  const repositories = useRepositories();
  const [conversations, setConversations] = useState([]);
  const [chatError, setChatError] = useState("");

  const reloadConversations = useCallback(async () => {
    try {
      setConversations(await chatService.listConversations());
      setChatError("");
    } catch (problem) {
      setChatError(problem.message);
    }
  }, []);

  useEffect(() => {
    reloadConversations();
  }, [reloadConversations]);

  async function removeConversation(id) {
    await chatService.deleteConversation(id);
    await reloadConversations();
  }

  // Removing a repository also removes its chats
  async function removeRepository(id) {
    await repositories.remove(id);
    await reloadConversations();
  }

  const value = {
    repositories: { ...repositories, remove: removeRepository },
    conversations,
    chatError,
    reloadConversations,
    removeConversation,
  };
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
