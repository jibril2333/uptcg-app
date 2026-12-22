/**
 * Optics of a slab of glass with a rounded rim, seen from straight above.
 *
 * The rim is a convex squircle: vertical at the outer edge, flat where it meets
 * the top surface. A ray entering the rim is bent towards the middle of the
 * slab (Snell's law), so the rim shows content that actually lies further in.
 * That compressed, partly mirrored band is what makes the material read as glass.
 */
const REFRACTIVE_INDEX = 1.5;
/** Height of the curved rim relative to its width. */
const RIM_RISE = 0.7;

export const PROFILE_SAMPLES = 160;

export type LensGeometry = { width: number; height: number; radius: number; bevel: number };

/** Rim width in CSS pixels. Small controls keep a flat, undistorted middle. */
export function bevelFor(width: number, height: number) {
  return Math.max(4, Math.min(22, Math.min(width, height) * 0.32));
}

function rimHeight(position: number) {
  return (1 - (1 - position) ** 4) ** 0.25;
}

/**
 * Inward shift, in pixels, of what is seen at each depth across the rim.
 * Index 0 is the outer edge; the last index is where the glass turns flat.
 */
export function refractionProfile({ width, height, bevel }: LensGeometry) {
  const step = 1 / PROFILE_SAMPLES;
  const thickness = bevel * 0.85;
  const shifts = Array.from({ length: PROFILE_SAMPLES + 1 }, (_, index) => {
    const position = index * step;
    const before = Math.max(0, position - step / 2);
    const after = Math.min(1, position + step / 2);
    const slope = (rimHeight(after) - rimHeight(before)) / (after - before) * RIM_RISE;
    const incidence = Math.atan(slope);
    const deviation = incidence - Math.asin(Math.sin(incidence) / REFRACTIVE_INDEX);
    return (rimHeight(position) * bevel * RIM_RISE + thickness) * Math.tan(deviation);
  });
  // The flat top must not move at all, or a frame appears where the rim ends.
  const rest = shifts[PROFILE_SAMPLES];
  const settled = shifts.map((shift, index) => shift - rest * (index / PROFILE_SAMPLES));
  // Cap the reach: a rim that shows distant content turns into loose fragments,
  // and past the middle of a small control it would leave the backdrop.
  const limit = Math.min(bevel * 1.35, Math.min(width, height) * 0.45);
  const peak = Math.max(...settled);
  const fit = peak > limit ? limit / peak : 1;
  return settled.map((shift) => Math.max(0, shift * fit));
}

/** Distance from the rounded edge, and the unit vector pointing out of it. */
export function edgeField(x: number, y: number, { width, height, radius }: Omit<LensGeometry, "bevel">) {
  const r = Math.max(1, Math.min(radius, width / 2, height / 2));
  const px = x - width / 2;
  const py = y - height / 2;
  const qx = Math.abs(px) - (width / 2 - r);
  const qy = Math.abs(py) - (height / 2 - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const length = Math.hypot(ox, oy);
  const depth = r - length - Math.min(Math.max(qx, qy), 0);
  const nx = length > 0 ? ox / length : Number(qx > qy);
  const ny = length > 0 ? oy / length : Number(qy >= qx);
  return { depth, nx: Math.sign(px) * nx, ny: Math.sign(py) * ny };
}

function smoothstep(from: number, to: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * Displacement texture: R/G hold the direction and strength of the shift,
 * B how much of the sharp, refracted rim is shown over the frosted middle.
 */
export function createLensPixels(geometry: LensGeometry, scale = 1) {
  const { width, height, bevel } = geometry;
  const profile = refractionProfile(geometry);
  const peak = Math.max(...profile) || 1;
  const columns = Math.max(2, Math.round(width * scale));
  const rows = Math.max(2, Math.round(height * scale));
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const offset = (row * columns + column) * 4;
      const x = (column + 0.5) * width / columns;
      const y = (row + 0.5) * height / rows;
      const { depth, nx, ny } = edgeField(x, y, geometry);
      const position = Math.max(0, Math.min(1, depth / bevel));
      const shift = profile[Math.round(position * PROFILE_SAMPLES)] / peak;
      pixels[offset] = 128 - nx * shift * 127;
      pixels[offset + 1] = 128 - ny * shift * 127;
      pixels[offset + 2] = 255 * (1 - smoothstep(0.35, 0.95, position));
      pixels[offset + 3] = 255;
    }
  }
  return { columns, rows, pixels, peak };
}

/**
 * Light caught by the rim: a thin bright line where the edge faces the lamp,
 * a weaker one on the far side where the light leaves the glass, and a faint
 * bloom inside. White, with the strength in the alpha channel.
 */
export function createRimPixels(geometry: LensGeometry, density: number, lampAngle = -118) {
  const { width, height, radius } = geometry;
  const columns = Math.max(2, Math.round(width * density));
  const rows = Math.max(2, Math.round(height * density));
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  const lampX = Math.cos(lampAngle * Math.PI / 180);
  const lampY = Math.sin(lampAngle * Math.PI / 180);
  const bloom = Math.min(9, Math.min(width, height) * 0.2);
  const corner = Math.max(1, Math.min(radius, width / 2, height / 2)) + bloom;
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) / density;
    const straight = y > corner && y < height - corner;
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5) / density;
      // Only the rim carries light; jump over the flat middle of tall panels.
      if (straight && x > bloom && x < width - bloom) {
        column = Math.max(column, Math.floor((width - bloom) * density) - 1);
        continue;
      }
      const { depth, nx, ny } = edgeField(x, y, geometry);
      if (depth <= 0 || depth >= bloom) continue;
      const facing = nx * lampX + ny * lampY;
      const lit = facing > 0 ? facing ** 1.6 : 0.72 * (-facing) ** 2.2;
      const line = Math.exp(-(((depth - 0.7) / 0.62) ** 2));
      const glow = (1 - depth / bloom) ** 2.4;
      const offset = (row * columns + column) * 4;
      pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = 255;
      pixels[offset + 3] = 255 * Math.min(1, line * (0.2 + 0.8 * lit) + glow * lit * 0.34);
    }
  }
  return { columns, rows, pixels };
}

export type GlassVariant = "regular" | "clear";

/**
 * Frost behind the flat middle, in CSS pixels. The rim stays much sharper.
 * Larger pieces are thicker glass: they scatter more, which also keeps busy
 * artwork from showing through as blotches behind a tall panel.
 */
export function frostFor({ width, height }: LensGeometry, variant: GlassVariant) {
  return variant === "clear" ? 0.6 : Math.max(7, Math.min(24, Math.min(width, height) * 0.11));
}

/** Blur of the refracted rim: thicker glass scatters more, a lens stays sharp. */
export function rimSoftness({ width, height }: LensGeometry, variant: GlassVariant) {
  return variant === "clear" ? 0.3 : Math.max(1.1, Math.min(4.5, Math.min(width, height) * 0.014));
}
