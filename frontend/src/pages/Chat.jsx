import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ChatWindow from "../components/ChatWindow.jsx";
import { useWorkspace } from "../context/WorkspaceContext.jsx";
import { useChat } from "../hooks/useChat.js";

export default function Chat() {
  const { conversationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { reloadConversations } = useWorkspace();
  const { conversation, pending, error, ask, review } = useChat(conversationId);
  const [failed, setFailed] = useState({ id: null, text: "" });
  const sent = useRef(null); // stops the first question from being sent twice

  async function send(question) {
    const ok = await ask(question);
    if (ok) reloadConversations(); // the newest chat moves to the top
    return ok;
  }

  async function startReview() {
    if (await review()) reloadConversations();
  }

  // Sends the question or review chosen on another screen
  useEffect(() => {
    const { question, review: wantsReview } = location.state || {};
    if ((!question && !wantsReview) || conversation?.id !== conversationId || sent.current === conversationId) return;
    sent.current = conversationId;
    navigate(location.pathname, { replace: true, state: null }); // a reload must not ask again
    if (conversation.messages.length > 0) return;
    if (wantsReview) startReview();
    else {
      send(question).then((ok) => !ok && setFailed({ id: conversationId, text: question }));
    }
  }, [conversation, conversationId, location.state]);

  if (!conversation) return <p className={error ? "error" : "muted"}>{error || "Loading…"}</p>;

  return (
    <ChatWindow
      key={conversation.id}
      messages={conversation.messages}
      pending={pending}
      error={error}
      draft={failed.id === conversation.id ? failed.text : ""}
      onAsk={send}
      onReview={startReview}
    />
  );
}
