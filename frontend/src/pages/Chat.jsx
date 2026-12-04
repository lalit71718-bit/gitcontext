import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ChatWindow from "../components/ChatWindow.jsx";
import { useChat } from "../hooks/useChat.js";
import * as chatService from "../services/chat.service.js";

export default function Chat() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [listError, setListError] = useState("");
  const { conversation, pending, error, ask } = useChat(conversationId);

  useEffect(() => {
    chatService.listConversations().then(setConversations).catch((problem) => setListError(problem.message));
  }, [conversationId]);

  async function remove(id) {
    if (!window.confirm("Delete this conversation?")) return;
    try {
      await chatService.deleteConversation(id);
      setConversations((list) => list.filter((item) => item.id !== id));
      if (id === conversationId) navigate("/chat");
    } catch (problem) {
      setListError(problem.message);
    }
  }

  return (
    <div className="chat-layout">
      <aside className="card stack">
        <strong>Conversations</strong>
        {listError && <p className="error">{listError}</p>}
        {conversations.length === 0 && <p className="muted">Start one from the <Link to="/">repository list</Link>.</p>}
        {conversations.map((item) => (
          <div className="row" key={item.id}>
            <Link to={`/chat/${item.id}`} className={item.id === conversationId ? "current" : ""}>{item.title}</Link>
            <span className="spacer" />
            <button className="link" onClick={() => remove(item.id)} aria-label="Delete conversation">✕</button>
          </div>
        ))}
      </aside>

      {conversation ? (
        <ChatWindow key={conversation.id} messages={conversation.messages} pending={pending} error={error} onAsk={ask} />
      ) : (
        <p className={error ? "error" : "muted"}>{error || (conversationId ? "Loading…" : "Choose a conversation.")}</p>
      )}
    </div>
  );
}
