import type { CSSProperties } from "react";

type Fill = CSSProperties & Record<"--fill" | "--on-fill" | "--argyle", string>;
/** Custom properties of one color, ready to be set as an inline style. */
export type Palette = Fill & Record<"--accent" | "--soft" | "--tint", string>;

const INK = "#16191f";
const PAPER = "#ffffff";

/** Linear sRGB of an OKLCH color; components outside 0–1 cannot be displayed. */
function linearRgb(lightness: number, chroma: number, hue: number) {
  const a = chroma * Math.cos(hue * Math.PI / 180);
  const b = chroma * Math.sin(hue * Math.PI / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The strongest displayable color of a hue at this lightness, up to a limit. */
function hex(lightness: number, limit: number, hue: number) {
  let chroma = limit;
  while (chroma > 0 && linearRgb(lightness, chroma, hue).some((value) => value < 0 || value > 1)) chroma -= 0.004;
  return `#${linearRgb(lightness, Math.max(chroma, 0), hue).map((value) => {
    const encoded = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(Math.max(encoded, 0), 1) * 255).toString(16).padStart(2, "0");
  }).join("")}`;
}

function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first: string, second: string) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

/** Lightness at which each hue looks most vivid: yellow light, blue deep. */
const LIGHTNESS = [
  [0, 0.72], [14, 0.68], [27, 0.58], [45, 0.72], [65, 0.79], [88, 0.85], [110, 0.85], [130, 0.8], [152, 0.74],
  [190, 0.77], [215, 0.75], [240, 0.7], [258, 0.58], [300, 0.58], [320, 0.62], [340, 0.71], [360, 0.72],
];

function vividLightness(hue: number) {
  const next = Math.max(LIGHTNESS.findIndex(([position]) => position >= hue), 1);
  const [[from, low], [to, high]] = [LIGHTNESS[next - 1], LIGHTNESS[next]];
  return low + (high - low) * (hue - from) / (to - from);
}

const known = new Map<number, Palette>();

/** A vivid color with everything that goes with it. Text on it is always readable. */
export function palette(hue: number): Palette {
  const cached = known.get(hue);
  if (cached) return cached;
  let lightness = vividLightness(hue);
  const isDeep = lightness < 0.66;
  const text = isDeep ? PAPER : INK;
  while (contrast(hex(lightness, 0.2, hue), text) < 4.6) lightness += isDeep ? -0.01 : 0.01;
  const result: Palette = {
    "--fill": hex(lightness, 0.2, hue),
    "--on-fill": text,
    "--argyle": `var(--argyle-${isDeep ? "dark" : "light"})`,
    "--accent": hex(0.42, 0.15, hue),
    "--soft": hex(0.915, 0.055, hue),
    "--tint": hex(0.968, 0.02, hue),
  };
  known.set(hue, result);
  return result;
}

/** Only the parts a tile needs. */
export function fillOf(hue: number): Fill {
  const { "--fill": fill, "--on-fill": onFill, "--argyle": argyle } = palette(hue);
  return { "--fill": fill, "--on-fill": onFill, "--argyle": argyle };
}

/** Red, blue, yellow, green and purple, the five colors of the cards. */
export const ENERGY_HUES: Record<string, number> = { 赤: 27, 青: 258, 黄: 88, 緑: 152, 紫: 300 };

/** Every section of the site has a color of its own. */
export const SECTION_HUES = {
  home: 27, cards: 258, upcoming: 355, rules: 152, decks: 300, collection: 88, settings: 190,
};

export type Section = keyof typeof SECTION_HUES;

export function sectionOf(pathname: string): Section {
  const name = pathname.split("/")[1] ?? "";
  return Object.hasOwn(SECTION_HUES, name) ? name as Section : "home";
}
