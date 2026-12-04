import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble.jsx";

export default function ChatWindow({ messages, pending, error, onAsk }) {
  const [text, setText] = useState("");
  const bottom = useRef(null);

  // Scroll down when a new message appears
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, pending]);

  async function submit(event) {
    event.preventDefault();
    const question = text.trim();
    if (!question || pending) return;
    setText("");
    if (!(await onAsk(question))) setText(question); // give the question back if it failed
  }

  return (
    <section className="chat-window">
      <div className="messages">
        {messages.length === 0 && !pending && <p className="muted">Ask something about this repository.</p>}
        {messages.map((message) => <MessageBubble key={message.id} message={message} />)}
        {pending && (
          <>
            <MessageBubble message={{ role: "USER", content: pending }} />
            <p className="muted">Searching the code and writing an answer…</p>
          </>
        )}
        <div ref={bottom} />
      </div>
      {error && <p className="error">{error}</p>}
      <p className="muted small">Each question is answered on its own. Check suggested code before using it.</p>
      <form className="row" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder="Where is login handled?" />
        <button disabled={Boolean(pending) || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
