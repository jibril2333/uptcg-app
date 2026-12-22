"use client";

import { useEffect, useRef } from "react";
import { invalidateScene } from "./scene-lens";
import { SOFT_HEIGHT, SOFT_WIDTH, blurPixels, toneWallpaper } from "./soft-pixels";

const OUTPUT_SCALE = 10;
let version = 0;

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Enlarges in two smooth steps; the browser stretches the rest without visible squares. */
function present(output: HTMLCanvasElement, small: HTMLCanvasElement) {
  const middle = surface(small.width * 3, small.height * 3);
  output.width = small.width * OUTPUT_SCALE;
  output.height = small.height * OUTPUT_SCALE;
  let from = small;
  for (const canvas of [middle, output]) {
    const context = canvas.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(from, 0, 0, canvas.width, canvas.height);
    from = canvas;
  }
  output.dataset.ready = String(++version);
  invalidateScene(700);
}

/**
 * Artwork reduced to soft color, drawn once into a small canvas. A CSS blur
 * would look the same but is computed again whenever something above it moves.
 */
export function SoftScene({ className, colors, src, tone = "art" }: {
  className?: string;
  /** Used when there is no artwork: three glows on a pale ground. */
  colors?: [string, string, string];
  src?: string;
  tone?: "art" | "wallpaper";
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const palette = colors?.join("|") ?? "";

  useEffect(() => {
    const output = canvas.current;
    if (!output) return;
    const isPortrait = output.clientHeight > output.clientWidth;
    const small = isPortrait ? surface(SOFT_HEIGHT, SOFT_WIDTH) : surface(SOFT_WIDTH, SOFT_HEIGHT);
    const context = small.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    if (!src) {
      context.fillStyle = "#eff5fc";
      context.fillRect(0, 0, small.width, small.height);
      const spots = [[0.08, 0.04, 0.62], [0.96, 0.22, 0.6], [0.4, 1.08, 0.66]];
      palette.split("|").forEach((color, index) => {
        const [x, y, radius] = spots[index];
        const glow = context.createRadialGradient(x * small.width, y * small.height, 0, x * small.width, y * small.height, radius * SOFT_WIDTH);
        // Fading to `transparent` would pass through gray: that is transparent black.
        glow.addColorStop(0, color.replace(")", " / .66)"));
        glow.addColorStop(1, color.replace(")", " / 0)"));
        context.fillStyle = glow;
        context.fillRect(0, 0, small.width, small.height);
      });
      // Browsers dither gradients; enlarged, that noise would show as streaks.
      const pixels = context.getImageData(0, 0, small.width, small.height);
      blurPixels(pixels.data, small.width, small.height, 3);
      context.putImageData(pixels, 0, 0);
      present(output, small);
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.src = src;
    image.decode().then(() => {
      if (cancelled) return;
      const scale = Math.max(small.width / image.naturalWidth, small.height / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.imageSmoothingQuality = "high";
      // Covers keep their artwork on the right.
      context.drawImage(image, (small.width - width) * 0.8, (small.height - height) / 2, width, height);
      const pixels = context.getImageData(0, 0, small.width, small.height);
      blurPixels(pixels.data, small.width, small.height, tone === "art" ? 1 : isPortrait ? 6 : 4);
      if (tone === "wallpaper") toneWallpaper(pixels.data);
      context.putImageData(pixels, 0, 0);
      present(output, small);
    }).catch(() => { /* Without the cover the page keeps its plain ground. */ });
    return () => { cancelled = true; };
  }, [palette, src, tone]);

  return <canvas ref={canvas} className={`soft-scene${className ? ` ${className}` : ""}`} aria-hidden="true" />;
}
