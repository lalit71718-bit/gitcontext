import { useEffect, useState } from "react";
import * as chatService from "../services/chat.service.js";

// Loads one conversation, sends new questions and asks for code reviews
export function useChat(conversationId) {
  const [conversation, setConversation] = useState(null);
  const [waiting, setWaiting] = useState(null); // question waiting for an answer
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

  // Shows the question while waiting, then adds the saved question and answer
  async function exchange(content, note, request) {
    setWaiting({ conversationId, content, note });
    setError("");
    try {
      const { question, answer } = await request();
      setConversation((current) =>
        current?.id === conversationId ? { ...current, messages: [...current.messages, question, answer] } : current
      );
      return true;
    } catch (problem) {
      setError(problem.message);
      return false;
    } finally {
      setWaiting(null);
    }
  }

  const ask = (content) =>
    exchange(content, "Searching the code and writing an answer…", () => chatService.sendMessage(conversationId, content));
  const review = () =>
    exchange("Review the code for bugs", "Reviewing the files. This can take a few minutes…", () =>
      chatService.reviewCode(conversationId)
    );

  // A question belongs to one chat, so it is not shown after switching to another
  const pending = waiting?.conversationId === conversationId ? waiting : null;
  return { conversation, pending, error, ask, review };
}
