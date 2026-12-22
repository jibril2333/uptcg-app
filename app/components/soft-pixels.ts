/** Soft scenes are computed at this size and stretched, so no blur runs while scrolling. */
export const SOFT_WIDTH = 48;
export const SOFT_HEIGHT = 32;

/** One pass of a box blur along rows or columns. Edges repeat. */
function boxBlur(source: Float32Array, target: Float32Array, width: number, height: number, radius: number, vertical: boolean) {
  const length = vertical ? height : width;
  const lines = vertical ? width : height;
  const along = (vertical ? width : 1) * 3;
  const across = (vertical ? 1 : width) * 3;
  const weight = 1 / (radius * 2 + 1);
  for (let line = 0; line < lines; line++) {
    for (let channel = 0; channel < 3; channel++) {
      const start = line * across + channel;
      const at = (index: number) => source[start + Math.max(0, Math.min(length - 1, index)) * along];
      let sum = 0;
      for (let index = -radius; index <= radius; index++) sum += at(index);
      for (let index = 0; index < length; index++) {
        target[start + index * along] = sum * weight;
        sum += at(index + radius + 1) - at(index - radius);
      }
    }
  }
}

/** Blurs RGBA pixels in place. Three box passes are close to a Gaussian. */
export function blurPixels(pixels: Uint8ClampedArray, width: number, height: number, radius: number) {
  let front = new Float32Array(width * height * 3);
  let back = new Float32Array(front.length);
  for (let index = 0; index < width * height; index++) {
    for (let channel = 0; channel < 3; channel++) front[index * 3 + channel] = pixels[index * 4 + channel];
  }
  for (let pass = 0; pass < 3; pass++) {
    for (const vertical of [false, true]) {
      boxBlur(front, back, width, height, radius, vertical);
      [front, back] = [back, front];
    }
  }
  for (let index = 0; index < width * height; index++) {
    for (let channel = 0; channel < 3; channel++) pixels[index * 4 + channel] = front[index * 3 + channel];
    pixels[index * 4 + 3] = 255;
  }
}

/** Darkest channel average a wallpaper may have; small text on it stays readable. */
export const WALLPAPER_FLOOR = 0.83;

/**
 * Keeps the hue of the artwork and moves its lightness into a narrow bright
 * band, so any cover gives a colorful scene that dark text can sit on.
 */
export function wallpaperTone(red: number, green: number, blue: number): [number, number, number] {
  const luma = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const lightness = 255 * (WALLPAPER_FLOOR + 0.11 * (luma / 255));
  const chroma = Math.max(red, green, blue) - Math.min(red, green, blue);
  // Dull covers get a little more color, vivid ones are held back.
  const gain = chroma > 0 ? Math.min(1.5, 62 / chroma) : 0;
  return [red, green, blue].map((channel) => Math.max(0, Math.min(255, lightness + (channel - luma) * gain))) as [number, number, number];
}

export function toneWallpaper(pixels: Uint8ClampedArray) {
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const tone = wallpaperTone(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
    pixels.set(tone, offset);
  }
}
