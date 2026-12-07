import { DEFAULT_ACCENT, DEFAULT_PRIMARY } from "./settings";

// Setzt die Markenfarben als CSS-Variablen. Bei den Standardfarben (Schwarz/Gold) bleibt alles wie in index.css
// (dort stehen die exakten bisherigen Farbtöne), sonst werden die Varianten aus den zwei Grundfarben berechnet.

const HEX = /^#[0-9a-fA-F]{6}$/;

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
// amount > 0 mischt mit Weiß, amount < 0 mit Schwarz
const mix = (rgb, amount) => rgb.map((v) => (amount >= 0 ? v + (255 - v) * amount : v * (1 + amount)));

// Abstand der bisherigen FlavorHaus-Töne zur Akzentfarbe #f6ba20
const ACCENT_VARIANTS = {
  "--accent-dark": -0.08,        // #e3a619 (Hover)
  "--accent-dark-2": -0.09,      // #e0a218 (Kontakt-Knopf Hover)
  "--accent-medium": -0.05,      // #eab11e (Knopf im Header)
  "--accent-strong": -0.06,      // #e9b000 (Bestellen-Knopf)
  "--accent-strong-dark": -0.19, // #c99300 (Bestellen-Knopf Hover)
  "--accent-light": 0.38,        // #ffd37a (Hover-Text in der Menüleiste)
  "--accent-soft": 0.86,         // #fdf3e1 (Sprachmenü Hover)
  "--accent-soft-2": 0.7,        // #fbe7c0 (Sprachmenü aktiv)
  "--accent-tint": 0.82,         // #fff2d9 (KI-Ergebnis)
};

const ACCENT_PROPERTIES = ["--accent", "--accent-rgb", "--accent-glow-rgb", "--accent-shadow-rgb", "--on-accent", "--accent-text", "--accent-on-dark", ...Object.keys(ACCENT_VARIANTS)];
const PRIMARY_PROPERTIES = ["--primary", "--primary-rgb", "--on-primary", "--primary-text"];
// Hintergrund der Seite (--fx-bg in index.css)
const PAGE_BG = "#ffffff";

// Kontrast nach WCAG: weiße oder dunkle Schrift, je nachdem was besser lesbar ist
const DARK_TEXT = "#121212";
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
export const readableTextOn = (hex) => {
  const background = luminance(toRgb(hex));
  return contrast(background, 1) >= contrast(background, luminance(toRgb(DARK_TEXT))) ? "#fff" : DARK_TEXT;
};

// Hauptfarbe als Schrift auf der hellen Seite: so lange abdunkeln, bis der Kontrast mindestens 4.5 ist
const readablePrimaryText = (hex) => {
  const background = luminance(toRgb(PAGE_BG));
  let rgb = toRgb(hex);
  for (let i = 0; i < 20 && contrast(luminance(rgb), background) < 4.5; i += 1) rgb = mix(rgb, -0.1);
  return toHex(rgb);
};

export const applyTheme = (primaryColor, accentColor) => {
  const style = document.documentElement.style;

  const primary = (primaryColor || "").toLowerCase();
  if (HEX.test(primary) && primary !== DEFAULT_PRIMARY) {
    style.setProperty("--primary", primary);
    style.setProperty("--primary-rgb", toRgb(primary).join(", "));
    style.setProperty("--on-primary", readableTextOn(primary));
    style.setProperty("--primary-text", readablePrimaryText(primary));
  } else {
    PRIMARY_PROPERTIES.forEach((p) => style.removeProperty(p));
  }

  const accent = (accentColor || "").toLowerCase();
  if (HEX.test(accent) && accent !== DEFAULT_ACCENT) {
    const rgb = toRgb(accent);
    style.setProperty("--accent", accent);
    style.setProperty("--accent-rgb", rgb.join(", "));
    style.setProperty("--accent-glow-rgb", rgb.join(", "));
    style.setProperty("--accent-shadow-rgb", rgb.join(", "));
    style.setProperty("--on-accent", readableTextOn(accent));
    Object.entries(ACCENT_VARIANTS).forEach(([property, amount]) => style.setProperty(property, toHex(mix(rgb, amount))));
    style.setProperty("--accent-text", readablePrimaryText(accent));
    style.setProperty("--accent-on-dark", toHex(mix(rgb, 0.35)));
  } else {
    ACCENT_PROPERTIES.forEach((p) => style.removeProperty(p));
  }

  // Aktiver/Hover-Link in der Menüleiste: Akzentfarbe nur, wenn sie auf der Hauptfarbe lesbar ist (Kontrast >= 3)
  const customColors = HEX.test(primary) && HEX.test(accent) && (primary !== DEFAULT_PRIMARY || accent !== DEFAULT_ACCENT);
  if (customColors) {
    const background = luminance(toRgb(primary));
    const fallback = readableTextOn(primary);
    const pick = (hex) => (contrast(luminance(toRgb(hex)), background) >= 3 ? hex : fallback);
    style.setProperty("--nav-active", pick(accent));
    style.setProperty("--nav-hover", pick(toHex(mix(toRgb(accent), ACCENT_VARIANTS["--accent-light"]))));
  } else {
    ["--nav-active", "--nav-hover"].forEach((p) => style.removeProperty(p));
  }
};
