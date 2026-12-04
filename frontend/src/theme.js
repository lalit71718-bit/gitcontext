// Background colors the user can choose. The choice is saved in this browser.
const STORAGE_KEY = "gitcontext.theme";

export const THEMES = [
  { id: "black", name: "Black", bg: "#000000" },
  { id: "dark", name: "Charcoal", bg: "#212121" },
  { id: "midnight", name: "Midnight", bg: "#0b1220" },
  { id: "forest", name: "Forest", bg: "#0d1a14" },
  { id: "plum", name: "Plum", bg: "#1a1022" },
  { id: "light", name: "White", bg: "#ffffff" },
  { id: "sand", name: "Sand", bg: "#f5efe2" },
];

const isColor = (value) => /^#[0-9a-f]{6}$/i.test(value);

// Light backgrounds need dark text, and dark backgrounds need light text
export function isLight(color) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const part = parseInt(color.slice(start, start + 2), 16) / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179;
}

export function getBackground() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && isColor(saved) ? saved : THEMES[0].bg;
  } catch {
    return THEMES[0].bg; // storage can be blocked by the browser
  }
}

export function applyBackground(color) {
  if (!isColor(color)) return;
  const root = document.documentElement;
  root.style.setProperty("--bg", color);
  root.dataset.mode = isLight(color) ? "light" : "dark";
}

export function saveBackground(color) {
  applyBackground(color);
  try {
    localStorage.setItem(STORAGE_KEY, color);
  } catch {
    // The color still applies until the page is reloaded
  }
}
