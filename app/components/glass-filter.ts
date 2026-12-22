import { bevelFor, createLensPixels, createRimPixels, type LensGeometry } from "./liquid-optics";

const svgNS = "http://www.w3.org/2000/svg";
const MAX_LENS_TEXTURE = 900;
const lensTextures = new Map<string, { url: string; peak: number }>();

export type GlassVariant = "regular" | "clear";

/** Frost behind the flat middle, in CSS pixels. The rim stays much sharper. */
const FROST: Record<GlassVariant, number> = { regular: 9, clear: 0.6 };

const RIM_SOFTNESS: Record<GlassVariant, number> = { regular: 1.1, clear: 0.3 };

function svgNode(name: string, attributes: Record<string, string | number>) {
  const node = document.createElementNS(svgNS, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
}

export function surfaceGeometry(element: HTMLElement): LensGeometry | null {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  if (width < 8 || height < 8) return null;
  const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
  return { width, height, radius, bevel: bevelFor(width, height) };
}

/** Surfaces of the same size share one texture; a resize only keeps the latest few. */
function lensTexture(geometry: LensGeometry) {
  const { width, height, radius } = geometry;
  const key = `${width}x${height}/${Math.min(radius, width / 2, height / 2)}`;
  const cached = lensTextures.get(key);
  if (cached) return cached;
  const density = Math.min(3, window.devicePixelRatio || 1, MAX_LENS_TEXTURE / Math.max(width, height));
  const { columns, rows, pixels, peak } = createLensPixels(geometry, density);
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.putImageData(new ImageData(pixels, columns, rows), 0, 0);
  const texture = { url: canvas.toDataURL(), peak };
  lensTextures.set(key, texture);
  if (lensTextures.size > 24) lensTextures.delete(lensTextures.keys().next().value!);
  return texture;
}

/** Rebuild the filter owned by one surface. Returns false when it cannot be drawn. */
export function updateGlassFilter(filter: SVGFilterElement, geometry: LensGeometry, variant: GlassVariant) {
  const texture = lensTexture(geometry);
  if (!texture) return false;
  const { width, height } = geometry;
  filter.setAttribute("width", String(width));
  filter.setAttribute("height", String(height));

  const nodes = [
    svgNode("feImage", { href: texture.url, x: 0, y: 0, width, height, preserveAspectRatio: "none", result: "texture" }),
    svgNode("feGaussianBlur", { in: "SourceGraphic", stdDeviation: FROST[variant], edgeMode: "duplicate", result: "frosted" }),
    svgNode("feGaussianBlur", { in: "SourceGraphic", stdDeviation: RIM_SOFTNESS[variant], edgeMode: "duplicate", result: "scene" }),
  ];

  // An 8-bit 128 is not exactly one half. Normalize it so the flat middle is
  // truly still, and turn blue into the mask of the refracted rim.
  const lens = svgNode("feComponentTransfer", { in: "texture", result: "lens" });
  for (const channel of ["R", "G"]) {
    lens.append(svgNode(`feFunc${channel}`, { type: "linear", slope: 255 / 254, intercept: -1 / 254 }));
  }
  nodes.push(lens, svgNode("feColorMatrix", { in: "texture", type: "matrix", values: "0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 1 0 0", result: "rim" }));

  // Glass bends short wavelengths more: split red, green and blue slightly.
  [0.95, 1, 1.05].forEach((dispersion, channel) => {
    nodes.push(svgNode("feDisplacementMap", { in: "scene", in2: "lens", scale: texture.peak * 2 * dispersion, xChannelSelector: "R", yChannelSelector: "G", result: `bent${channel}` }));
    const matrix = Array.from({ length: 20 }, (_, index) => (index === channel * 6 || index === 18) ? 1 : 0);
    nodes.push(svgNode("feColorMatrix", { in: `bent${channel}`, type: "matrix", values: matrix.join(" "), result: `channel${channel}` }));
  });
  nodes.push(
    svgNode("feBlend", { in: "channel0", in2: "channel1", mode: "screen", result: "redGreen" }),
    svgNode("feBlend", { in: "redGreen", in2: "channel2", mode: "screen", result: "refracted" }),
    svgNode("feComposite", { in: "refracted", in2: "rim", operator: "in", result: "refractedRim" }),
  );
  const merge = svgNode("feMerge", {});
  merge.append(svgNode("feMergeNode", { in: "frosted" }), svgNode("feMergeNode", { in: "refractedRim" }));
  nodes.push(merge);
  filter.replaceChildren(...nodes);
  return true;
}

/** Cheap stand-in while a surface is still changing size. */
export function stretchGlassFilter(filter: SVGFilterElement, width: number, height: number) {
  for (const node of [filter, filter.querySelector("feImage")]) {
    node?.setAttribute("width", String(width));
    node?.setAttribute("height", String(height));
  }
}

/** Works in every browser: the highlight is an ordinary canvas above the glass. */
export function paintRim(canvas: HTMLCanvasElement, geometry: LensGeometry) {
  const density = Math.min(2, window.devicePixelRatio || 1);
  const { columns, rows, pixels } = createRimPixels(geometry, density);
  canvas.width = columns;
  canvas.height = rows;
  canvas.getContext("2d")?.putImageData(new ImageData(pixels, columns, rows), 0, 0);
}
