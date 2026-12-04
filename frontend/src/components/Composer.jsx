import Icon from "./Icon.jsx";

// The rounded question box. The parent holds the text and decides what sending does.
export default function Composer({ value, onChange, onSubmit, disabled, placeholder, children }) {
  function submit(event) {
    event.preventDefault();
    if (value.trim() && !disabled) onSubmit(value.trim());
  }

  return (
    <form className="composer" onSubmit={submit}>
      <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={4000} placeholder={placeholder} aria-label="Your question" />
      {children}
      <button className="send" disabled={disabled || !value.trim()} aria-label="Send">
        <Icon name="send" />
      </button>
    </form>
  );
}
