import { useState } from "react";
import { getBackground, saveBackground, THEMES } from "../theme.js";

// Ready-made background colors, plus any color of your own
export default function ThemePicker() {
  const [color, setColor] = useState(getBackground);

  function choose(next) {
    saveBackground(next);
    setColor(next);
  }

  return (
    <div className="theme-picker">
      <strong>Background color</strong>
      <div className="swatches">
        {THEMES.map((theme) => (
          <button
            type="button"
            key={theme.id}
            className="swatch"
            aria-pressed={color === theme.bg}
            onClick={() => choose(theme.bg)}
          >
            <span style={{ background: theme.bg }} />
            {theme.name}
          </button>
        ))}
        <label className="swatch">
          <input type="color" value={color} onChange={(e) => choose(e.target.value)} />
          Custom
        </label>
      </div>
    </div>
  );
}
