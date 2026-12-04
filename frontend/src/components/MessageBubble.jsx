// Splits text on ``` so code is shown in a code box. React escapes all text, so it is safe.
function Content({ text }) {
  return text.split("```").map((part, index) =>
    index % 2 === 1 ? (
      <pre key={index}><code>{part.replace(/^[\w+-]*\n/, "")}</code></pre>
    ) : (
      <span key={index} className="text">{part}</span>
    )
  );
}

export default function MessageBubble({ message }) {
  const fromUser = message.role === "USER";

  return (
    <div className={`bubble ${fromUser ? "user" : "assistant"}`}>
      <Content text={message.content} />
      {message.sources?.length > 0 && (
        <ul className="sources">
          {message.sources.map((source) => (
            <li key={source.number}>
              [{source.number}] {source.path}, lines {source.start_line}–{source.end_line}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
