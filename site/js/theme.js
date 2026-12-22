/* Per-child colour themes. A theme is five colours; the text colour that sits on
   the primary and accent colours is worked out here so every theme stays readable. */
export const KEYS = ["primary", "accent", "bg", "card", "text"];
export const DEFAULT = { primary: "#FFC233", accent: "#6D4CE0", bg: "#E9F5F1", card: "#FFFFFF", text: "#16324A" };
export const THEMES = [
  { id: "rose",   icon: "🌹", ar: "وردي ورد",     en: "Rose pink",  primary: "#FF8FB1", accent: "#C2255C", bg: "#FFF0F5", card: "#FFFFFF", text: "#4A1630" },
  { id: "mint",   icon: "🌿", ar: "نعناعي",       en: "Mint",       primary: "#7BE0B0", accent: "#0F7B5F", bg: "#E8FBF3", card: "#FFFFFF", text: "#12382C" },
  { id: "sky",    icon: "☁️", ar: "أزرق سماوي",   en: "Sky blue",   primary: "#7CC8FF", accent: "#1C64C4", bg: "#EAF5FF", card: "#FFFFFF", text: "#12305A" },
  { id: "violet", icon: "⭐", ar: "بنفسجي",       en: "Violet",     primary: "#C9B2FF", accent: "#6236D0", bg: "#F3EEFF", card: "#FFFFFF", text: "#2A1A55" },
  { id: "sunset", icon: "🌅", ar: "برتقالي دافئ", en: "Warm orange", primary: "#FFA552", accent: "#C2410C", bg: "#FFF3E6", card: "#FFFFFF", text: "#4A2412" },
  { id: "night",  icon: "🌙", ar: "ليلي",         en: "Night",      primary: "#FFD166", accent: "#A795FF", bg: "#111A2E", card: "#1E2942", text: "#EEF2FF" }
];

const HEX = /^#[0-9a-f]{6}$/i;
export const valid = th => !!th && typeof th === "object" && KEYS.every(k => HEX.test(th[k] || ""));
export const colorsOf = th => valid(th) ? th : DEFAULT;

function lum(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/* Dark ink or white, whichever reads better on the given colour. */
export const onColor = hex => contrast(hex, "#16324A") >= contrast(hex, "#FFFFFF") ? "#16324A" : "#FFFFFF";

const PROPS = ["--hr-primary", "--hr-on-primary", "--hr-accent", "--hr-on-accent", "--hr-bg", "--hr-card", "--hr-text"];
/* Apply on <html> so every colour derived from these variables follows. null = default look. */
export function apply(th) {
  const root = document.documentElement.style, meta = document.querySelector('meta[name="theme-color"]');
  if (!valid(th)) {
    PROPS.forEach(p => root.removeProperty(p)); root.removeProperty("color-scheme");
    if (meta) meta.content = DEFAULT.primary;
    return;
  }
  root.setProperty("--hr-primary", th.primary); root.setProperty("--hr-on-primary", onColor(th.primary));
  root.setProperty("--hr-accent", th.accent); root.setProperty("--hr-on-accent", onColor(th.accent));
  root.setProperty("--hr-bg", th.bg); root.setProperty("--hr-card", th.card); root.setProperty("--hr-text", th.text);
  root.setProperty("color-scheme", lum(th.bg) < 0.2 ? "dark" : "light");
  if (meta) meta.content = th.primary;
}
