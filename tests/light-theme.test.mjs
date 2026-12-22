import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (name) => readFile(new URL(`../app/${name}`, import.meta.url), "utf8");

function luminance(hex) {
  const [r, g, b] = hex.match(/[\da-f]{2}/gi).map((value) => Number.parseInt(value, 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("shared CSS declares a light scheme with readable text", async () => {
  const css = await read("globals.css");
  assert.match(css, /color-scheme: light/);
  assert.doesNotMatch(css, /color-scheme: dark/);
  const token = (name) => css.match(new RegExp(`--${name}: (#[\\da-f]{6})`, "i"))[1];
  for (const name of ["text", "muted"]) {
    const contrast = (luminance(token("bg")) + 0.05) / (luminance(token(name)) + 0.05);
    assert.ok(contrast >= 4.5, `--${name} contrast is ${contrast.toFixed(2)}`);
  }
});

test("glass has a blur where refraction is unavailable, and solid accessible surfaces", async () => {
  const css = await read("liquid-glass.css");
  assert.match(css, /-webkit-backdrop-filter: blur\(var\(--glass-frost\)\)/);
  assert.match(css, /backdrop-filter: var\(--glass-refraction, blur\(var\(--glass-frost\)\)\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /prefers-reduced-transparency: reduce/);
  assert.match(css, /prefers-contrast: more/);
  assert.match(css, /forced-colors: active/);
  assert.match(css, /background: Canvas !important/);
});

test("every bundled series cover has a small version", async () => {
  const { access, readdir } = await import("node:fs/promises");
  const { smallCover } = await import("../app/series-data.ts");
  const covers = (await readdir(new URL("../public/assets/series/", import.meta.url))).filter((name) => /\.(jpg|png)$/.test(name));
  assert.ok(covers.length > 0);
  for (const name of covers) {
    const small = smallCover(`/assets/series/${name}`);
    assert.match(small, /\/small\/.*\.webp$/);
    await access(new URL(`../public${small}`, import.meta.url));
  }
  const official = "/api/card-image?url=x";
  assert.equal(smallCover(official), official);
});
