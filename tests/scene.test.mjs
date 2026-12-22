import assert from "node:assert/strict";
import test from "node:test";
import { frostFor, rimSoftness } from "../app/components/liquid-optics.ts";
import { coverCrop, morphStart } from "../app/components/scene-geometry.ts";
import { blurPixels, toneWallpaper, wallpaperTone } from "../app/components/soft-pixels.ts";

const channel = (value) => value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

test("small text stays readable on the wallpaper of any artwork", () => {
  const muted = luminance([0x43, 0x55, 0x6b]);
  for (let r = 0; r <= 255; r += 15) for (let g = 0; g <= 255; g += 15) for (let b = 0; b <= 255; b += 15) {
    const contrast = (luminance(wallpaperTone(r, g, b)) + 0.05) / (muted + 0.05);
    assert.ok(contrast >= 4.5, `rgb(${r} ${g} ${b}) gives ${contrast.toFixed(2)}`);
  }
});

test("the wallpaper keeps the hue of the artwork and leaves gray neutral", () => {
  const [red, green, blue] = wallpaperTone(180, 40, 30);
  assert.ok(red > green && green > blue);
  const [r, g, b] = wallpaperTone(20, 20, 20);
  assert.ok(r === g && g === b);
});

test("blurring spreads a pixel, keeps the overall brightness and leaves flat color alone", () => {
  const flat = new Uint8ClampedArray(16 * 12 * 4).fill(120);
  blurPixels(flat, 16, 12, 3);
  for (let index = 0; index < flat.length; index += 4) assert.ok(Math.abs(flat[index] - 120) <= 1);

  const dot = new Uint8ClampedArray(21 * 21 * 4);
  const center = (10 * 21 + 10) * 4;
  dot[center] = 255;
  blurPixels(dot, 21, 21, 1);
  assert.ok(dot[center] < 64 && dot[center] > dot[center + 8]);
  assert.equal(dot[center - 4], dot[center + 4]);
  assert.equal(dot[center - 21 * 4], dot[center + 21 * 4]);
  toneWallpaper(dot);
  assert.ok(dot[center] > 200);
});

test("a cover is cropped like object-fit: cover", () => {
  assert.deepEqual(coverCrop({ width: 100, height: 100 }, { width: 50, height: 50 }, [0.5, 0.5]), [0, 0, 1, 1]);
  assert.deepEqual(coverCrop({ width: 200, height: 100 }, { width: 50, height: 50 }, [1, 0.5]), [0.5, 0, 0.5, 1]);
  assert.deepEqual(coverCrop({ width: 100, height: 200 }, { width: 50, height: 50 }, [0.5, 0]), [0, 0, 1, 0.5]);
  assert.deepEqual(coverCrop({ width: 100, height: 100 }, { width: 0, height: 0 }, [0.5, 0.5]), [0, 0, 1, 1]);
});

test("a morph starts exactly on the tile that was opened", () => {
  const origin = { left: 20, top: 400, width: 160, height: 90 };
  for (const target of [{ left: 0, top: 0, width: 390, height: 330 }, { left: 240, top: 0, width: 1200, height: 420 }]) {
    const { clipPath, transform } = morphStart(origin, target, 16);
    const [x, y, scale] = transform.match(/-?[\d.]+/g).map(Number);
    const [top, right, bottom, left] = clipPath.match(/[\d.]+(?=px)/g).map(Number);
    assert.ok(Math.abs(target.left + x + left * scale - origin.left) < 0.1);
    assert.ok(Math.abs(target.top + y + top * scale - origin.top) < 0.1);
    assert.ok(Math.abs((target.width - left - right) * scale - origin.width) < 0.2);
    assert.ok(Math.abs((target.height - top - bottom) * scale - origin.height) < 0.2);
  }
});

test("thicker glass scatters more, a clear lens stays sharp", () => {
  const bar = { width: 362, height: 62, radius: 31, bevel: 20 };
  const sheet = { width: 374, height: 780, radius: 34, bevel: 24 };
  assert.ok(frostFor(sheet, "regular") > frostFor(bar, "regular"));
  assert.ok(rimSoftness(sheet, "regular") > rimSoftness(bar, "regular"));
  assert.ok(rimSoftness(sheet, "regular") < frostFor(sheet, "regular") / 3, "the rim stays sharper than the middle");
  assert.ok(frostFor(sheet, "clear") < 1 && rimSoftness(sheet, "clear") < 1);
});
