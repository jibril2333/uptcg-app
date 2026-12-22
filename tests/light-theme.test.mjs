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
  for (const surface of ["paper", "ground"]) for (const name of ["text", "muted"]) {
    const contrast = (luminance(token(surface)) + 0.05) / (luminance(token(name)) + 0.05);
    assert.ok(contrast >= 4.5, `--${name} on --${surface} is ${contrast.toFixed(2)}`);
  }
});

test("text is readable on every color and its pale versions", async () => {
  const { contrast, palette } = await import("../app/components/palette.ts");
  const css = await read("globals.css");
  const [text, muted] = ["text", "muted"].map((name) => css.match(new RegExp(`--${name}: (#[\\da-f]{6})`, "i"))[1]);
  for (let hue = 0; hue < 360; hue++) {
    const colors = palette(hue);
    const pairs = [
      ["--on-fill", colors["--on-fill"], "--fill"], ["--accent", colors["--accent"], "--soft"], ["--accent", colors["--accent"], "--tint"],
      ["--text", text, "--soft"], ["--muted", muted, "--soft"], ["--muted", muted, "--tint"],
    ];
    for (const [name, ink, surface] of pairs) {
      const value = contrast(ink, colors[surface]);
      assert.ok(value >= 4.5, `${name} on ${surface} at hue ${hue} is ${value.toFixed(2)}`);
    }
  }
});

test("every section has its own color", async () => {
  const { palette, sectionOf, SECTION_HUES } = await import("../app/components/palette.ts");
  assert.equal(new Set(Object.values(SECTION_HUES).map((hue) => palette(hue)["--fill"])).size, Object.keys(SECTION_HUES).length);
  assert.equal(sectionOf("/"), "home");
  assert.equal(sectionOf("/decks/new"), "decks");
  assert.equal(sectionOf("/constructor"), "home");
});

test("the interface stays cheap to paint and respects accessibility settings", async () => {
  const css = await read("globals.css");
  assert.doesNotMatch(css, /backdrop-filter|mix-blend-mode|blur\(/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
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
  const official = "/api/series-cover?code=NEW";
  assert.equal(smallCover(official), `${official}&size=small`);
});
