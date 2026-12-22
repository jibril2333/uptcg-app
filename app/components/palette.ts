import type { CSSProperties } from "react";

/** Shades of one hue as custom properties, ready to be set as an inline style. */
export type Palette = CSSProperties & Record<"--fill" | "--accent" | "--mark" | "--soft", string>;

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

const known = new Map<number, Palette>();

/**
 * Deep, muted shades: `--fill` carries white text, `--accent` is for text on
 * light surfaces, `--mark` for thin lines, `--soft` for quiet surfaces.
 */
export function palette(hue: number): Palette {
  const cached = known.get(hue);
  if (cached) return cached;
  // Yellow and green turn muddy when they are as dark as the other hues.
  const lift = Math.max(0, 1 - Math.abs(hue - 95) / 60) * 0.05;
  const result: Palette = {
    "--fill": hex(0.4 + lift, 0.125, hue),
    "--accent": hex(0.44 + lift, 0.14, hue),
    "--mark": hex(0.6 + lift, 0.15, hue),
    "--soft": hex(0.945, 0.02, hue),
  };
  known.set(hue, result);
  return result;
}

/** Red, blue, yellow, green and purple, the five colors of the cards. */
export const ENERGY_HUES: Record<string, number> = { 赤: 27, 青: 258, 黄: 88, 緑: 152, 紫: 300 };

/** Every section of the site has a shade of its own. */
export const SECTION_HUES = {
  home: 18, cards: 258, upcoming: 350, rules: 160, decks: 296, collection: 70, settings: 205,
};

export type Section = keyof typeof SECTION_HUES;

export function sectionOf(pathname: string): Section {
  const name = pathname.split("/")[1] ?? "";
  return Object.hasOwn(SECTION_HUES, name) ? name as Section : "home";
}
