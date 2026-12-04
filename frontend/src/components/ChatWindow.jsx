import { useEffect, useRef, useState } from "react";
import Composer from "./Composer.jsx";
import MessageBubble from "./MessageBubble.jsx";

export default function ChatWindow({ messages, pending, error, draft, onAsk, onReview }) {
  const [text, setText] = useState("");
  const bottom = useRef(null);

  // Scroll down when a new message appears
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, pending]);

  // A first question that failed is put back in the box
  useEffect(() => {
    if (draft) setText(draft);
  }, [draft]);

  async function submit(question) {
    setText("");
    if (!(await onAsk(question))) setText(question); // give the question back if it failed
  }

  return (
    <section className="chat-window">
      <div className="messages">
        <div className="thread">
          {messages.length === 0 && !pending && <p className="muted">Ask something about this repository.</p>}
          {messages.map((message) => <MessageBubble key={message.id} message={message} />)}
          {pending && (
            <>
              <MessageBubble message={{ role: "USER", content: pending.content }} />
              <p className="muted" role="status">{pending.note}</p>
            </>
          )}
          <div ref={bottom} />
        </div>
      </div>
      <div className="thread dock">
        {error && <p className="error">{error}</p>}
        <Composer value={text} onChange={setText} onSubmit={submit} disabled={Boolean(pending)} placeholder="Ask about your code" />
        <div className="ideas">
          <button type="button" className="chip" onClick={onReview} disabled={Boolean(pending)}>Review code for bugs</button>
        </div>
        <p className="muted small">The chat remembers recent messages. Check suggested code before using it.</p>
      </div>
    </section>
  );
}
