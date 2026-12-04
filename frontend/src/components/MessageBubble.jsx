import { useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

// A code box with a Copy button
function CodeBlock({ node, children, ...props }) {
  const box = useRef(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(box.current.textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // the browser refused, so the text can still be selected by hand
    }
  }

  return (
    <div className="code-block">
      <button type="button" className="secondary copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
      <pre ref={box} {...props}>{children}</pre>
    </div>
  );
}

const COMPONENTS = {
  pre: CodeBlock,
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  table: ({ node, ...props }) => <div className="table-scroll"><table {...props} /></div>,
};

// Answers are Markdown. react-markdown ignores raw HTML, and images are blocked because
// text hidden in a repository could make the model add an image that sends data elsewhere.
function Answer({ text }) {
  return (
    <div className="markdown">
      <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTS} disallowedElements={["img"]}>
        {text}
      </Markdown>
    </div>
  );
}

export default function MessageBubble({ message }) {
  const fromUser = message.role === "USER";

  return (
    <div className={`bubble ${fromUser ? "user" : "assistant"}`}>
      {fromUser ? <span className="text">{message.content}</span> : <Answer text={message.content} />}
      {message.sources?.length > 0 && (
        <details className="sources">
          <summary>Sources ({message.sources.length})</summary>
          <ul>
            {message.sources.map((source) => (
              <li key={source.number}>
                [{source.number}] {source.path}, lines {source.start_line}–{source.end_line}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
