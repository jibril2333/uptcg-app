type Size = { width: number; height: number };

/** Texture region shown by `object-fit: cover`, as [x, y, width, height] from 0 to 1. */
export function coverCrop(image: Size, box: Size, position: readonly [number, number]): [number, number, number, number] {
  if (!box.width || !box.height) return [0, 0, 1, 1];
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const width = box.width / (image.width * scale);
  const height = box.height / (image.height * scale);
  return [(1 - width) * position[0], (1 - height) * position[1], width, height];
}

/** Focus of the cover art, as fractions of its box. */
const FOCUS = [0.8, 0.3] as const;

/**
 * Start of a morph: how to place `target` so that it covers `origin` without
 * changing its proportions, and which part of it to show. Both boxes are in
 * viewport coordinates; the transform origin is the top left corner.
 */
export function morphStart(origin: Size & { left: number; top: number }, target: Size & { left: number; top: number }, radius: number) {
  const scale = Math.max(origin.width / target.width, origin.height / target.height);
  const spareX = target.width * scale - origin.width;
  const spareY = target.height * scale - origin.height;
  const left = spareX * FOCUS[0];
  const top = spareY * FOCUS[1];
  const inset = [top, spareX - left, spareY - top, left].map((value) => `${Math.max(0, value / scale).toFixed(2)}px`).join(" ");
  return {
    clipPath: `inset(${inset} round ${(radius / scale).toFixed(2)}px)`,
    transform: `translate(${(origin.left - left - target.left).toFixed(2)}px, ${(origin.top - top - target.top).toFixed(2)}px) scale(${scale.toFixed(4)})`,
  };
}
