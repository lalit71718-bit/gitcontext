import { useEffect, useState } from "react";
import * as chatService from "../services/chat.service.js";

// Loads one conversation and sends new questions
export function useChat(conversationId) {
  const [conversation, setConversation] = useState(null);
  const [pending, setPending] = useState(""); // question waiting for an answer
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true; // ignores replies that arrive after switching conversation
    setConversation(null);
    setError("");
    if (conversationId) {
      chatService
        .getConversation(conversationId)
        .then((data) => active && setConversation(data))
        .catch((problem) => active && setError(problem.message));
    }
    return () => {
      active = false;
    };
  }, [conversationId]);

  async function ask(content) {
    setPending(content);
    setError("");
    try {
      const { question, answer } = await chatService.sendMessage(conversationId, content);
      setConversation((current) =>
        current?.id === conversationId ? { ...current, messages: [...current.messages, question, answer] } : current
      );
      return true;
    } catch (problem) {
      setError(problem.message);
      return false;
    } finally {
      setPending("");
    }
  }

  return { conversation, pending, error, ask };
}
